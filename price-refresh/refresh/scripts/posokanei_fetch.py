#!/usr/bin/env python3
"""FoodScan 114.1 · Polite direct fetcher for the Greek Ministry of Development price observatory (posokanei.gov.gr).

Public-sector data (Law 4727/2020, Directive (EU) 2019/1024).
Reads posokanei.gov.gr/robots.txt first and strictly honours Allow/Disallow and Crawl-delay (default >= 1.1 s between
requests, single-threaded, identifying User-Agent). Never bypasses any captcha, login, or bot wall: an HTTP 403 or
repeated 429 exits non-zero so refresh-prices.mjs falls back cleanly to the archive or previous seed.

Fetches one top-level category at a time (splitting any category approaching the API's 10,000-result pagination ceiling
into its children) with `countries=all` and `page_size=100`, deduplicating by product `id`, and writes the exact
snapshot JSON schema expected by refresh/src/posokanei.mjs and tools/build-price-data.mjs.

Usage:
  python3 refresh/scripts/posokanei_fetch.py --out work/pk.json [--delay 1.15] [--countries all] [--min-products 5000]
"""
import argparse
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API_BASE = "https://api.posokanei.gov.gr"
SITE_BASE = "https://posokanei.gov.gr"
UA = "FoodScan-refresh/114 (+https://food-scan.gearuptofit.com/how/; daily price refresh, polite)"
PAGE_SIZE = 100
SPLIT_LIMIT = 9000  # API truncates flat queries at 10,000; split any category above this into children.


def log(*args):
    print("[posokanei_fetch]", *args, file=sys.stderr, flush=True)


def parse_robots(text, agent="foodscan-refresh"):
    """Minimal RFC 9309 check for '/' and Crawl-delay."""
    groups = []
    cur = None
    last_ua = False
    for raw in str(text or "").splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        k, v = [p.strip() for p in line.split(":", 1)]
        kl = k.lower()
        if kl == "user-agent":
            if not last_ua:
                cur = {"agents": [], "rules": [], "delay": None}
                groups.append(cur)
            cur["agents"].append(v.lower())
            last_ua = True
            continue
        last_ua = False
        if cur is None:
            continue
        if kl in ("allow", "disallow"):
            cur["rules"].append((kl == "allow", v))
        elif kl == "crawl-delay":
            try:
                cur["delay"] = max(0.0, float(v))
            except ValueError:
                pass
    mine = [g for g in groups if any(a != "*" and a in agent.lower() for a in g["agents"])]
    chosen = mine if mine else [g for g in groups if "*" in g["agents"]]
    rules = [r for g in chosen for r in g["rules"]]
    delays = [g["delay"] for g in chosen if g["delay"] is not None]
    delay = max(delays) if delays else 1.0
    # Check root path "/"
    best = None
    for allow, path in rules:
        if not path:
            continue
        if path == "/" or path == "/*":
            if best is None or len(path) > best[0] or (len(path) == best[0] and allow):
                best = (len(path), allow)
    allowed_root = True if best is None else best[1]
    return {"allowed": allowed_root, "delay": delay}


def http_get(url, accept="application/json", timeout=25, retries=3, base_delay=1.15):
    headers = {"User-Agent": UA, "Accept": accept}
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.status, resp.read().decode("utf-8", errors="replace"), dict(resp.headers)
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", errors="replace")[:200]
            except Exception:
                pass
            if e.code == 403:
                raise RuntimeError(f"blocked_http_403: {url} ({body.strip()!r})")
            if e.code == 429:
                wait = max(15.0 * (attempt + 1), base_delay * 10)
                ra = e.headers.get("Retry-After") if e.headers else None
                if ra and re.fullmatch(r"\d+", ra.strip()):
                    wait = max(wait, float(ra.strip()))
                log(f"HTTP 429 on {url}, backing off {wait:.0f}s (attempt {attempt + 1}/{retries})")
                if attempt + 1 >= retries:
                    raise RuntimeError(f"rate_limited_http_429: {url}")
                time.sleep(wait)
                continue
            if 500 <= e.code < 600 and attempt + 1 < retries:
                wait = 3.0 * (attempt + 1)
                log(f"HTTP {e.code} on {url}, retrying in {wait:.0f}s")
                time.sleep(wait)
                continue
            raise RuntimeError(f"http_{e.code}: {url} ({body.strip()!r})")
        except Exception as e:
            last_err = e
            if attempt + 1 < retries:
                wait = 3.0 * (attempt + 1)
                log(f"network error on {url}: {e}; retrying in {wait:.0f}s")
                time.sleep(wait)
                continue
            raise RuntimeError(f"network_error: {url} ({e})") from last_err
    raise RuntimeError(f"failed: {url} ({last_err})")


def get_json(path, delay):
    status, body, _ = http_get(API_BASE + path, accept="application/json", base_delay=delay)
    if status != 200:
        raise RuntimeError(f"unexpected_http_{status}: {path}")
    return json.loads(body)


def sum_subtree_counts(node):
    c = int(node.get("product_count") or 0)
    for ch in node.get("children") or []:
        c += sum_subtree_counts(ch)
    return c


def plan_categories(tree):
    """Choose root categories, splitting any category >= SPLIT_LIMIT into its children."""
    plan = []
    for root in tree.get("tree") or []:
        cnt = sum_subtree_counts(root)
        children = root.get("children") or []
        if cnt >= SPLIT_LIMIT and children:
            for ch in children:
                plan.append((ch["category_id"], ch.get("name_en") or ch.get("name") or ch["category_id"], sum_subtree_counts(ch)))
        else:
            plan.append((root["category_id"], root.get("name_en") or root.get("name") or root["category_id"], cnt))
    return plan


def fetch_snapshot(delay=1.15, countries="all", min_products=5000):
    # 1. Respect robots.txt
    status, robots_txt, _ = http_get(SITE_BASE + "/robots.txt", accept="text/plain", retries=2, base_delay=delay)
    if status != 200 or "<html" in robots_txt[:500].lower():
        raise RuntimeError(f"robots_unreadable: HTTP {status}")
    rb = parse_robots(robots_txt)
    if not rb["allowed"]:
        raise RuntimeError("robots_disallows_root")
    effective_delay = max(float(delay), float(rb["delay"]) + 0.1)
    log(f"robots.txt ok (Crawl-delay={rb['delay']}s -> using {effective_delay:.2f}s)")
    time.sleep(effective_delay)

    # 2. Fetch catalog stats & category tree
    stats = get_json("/meta/stats", effective_delay)
    expected_total = int(stats.get("active_products") or stats.get("total_products") or 0)
    log(f"meta/stats: total={stats.get('total_products')} active={stats.get('active_products')} retailers={stats.get('retailer_count')} discounts={stats.get('products_on_discount')}")
    time.sleep(effective_delay)

    tree = get_json("/meta/categories/tree?include_counts=true&include_hidden=false", effective_delay)
    cats = plan_categories(tree)
    log(f"category plan: {len(cats)} categories, sum_counts={sum(c[2] for c in cats)}")
    time.sleep(effective_delay)

    # 3. Paginate each category politely
    by_id = {}
    requests_made = 3
    started = time.time()
    for ci, (cid, cname, est_cnt) in enumerate(cats, 1):
        page = 1
        total_pages = 1
        cat_got = 0
        while page <= total_pages:
            qs = urllib.parse.urlencode({
                "category": cid,
                "countries": countries,
                "page": page,
                "page_size": PAGE_SIZE,
            })
            doc = get_json(f"/products?{qs}", effective_delay)
            requests_made += 1
            prods = doc.get("products") or []
            if page == 1:
                total_pages = max(1, int(doc.get("total_pages") or 1))
                reported_total = int(doc.get("total") or 0)
                if reported_total >= 10000:
                    log(f"WARNING: category {cname} ({cid}) hit 10,000 cap (total={reported_total})")
            for p in prods:
                pid = p.get("id")
                if pid:
                    by_id[pid] = p
                    cat_got += 1
            if not prods or not doc.get("has_next"):
                break
            page += 1
            time.sleep(effective_delay)
        log(f"[{ci}/{len(cats)}] {cname}: {cat_got} rows in {page} pages (unique so far: {len(by_id)}, {time.time() - started:.0f}s)")
        if ci < len(cats):
            time.sleep(effective_delay)

    products = [by_id[k] for k in sorted(by_id.keys())]
    if len(products) < min_products:
        raise RuntimeError(f"too_few_products: collected {len(products)} < min {min_products}")
    if expected_total > 0 and len(products) < expected_total * 0.85:
        raise RuntimeError(f"incomplete_snapshot: collected {len(products)} vs active {expected_total}")

    # Determine true snapshot date from newest GR retailer_prices.last_updated (fallback: today UTC)
    newest_day = ""
    by_country = {}
    gr_chains = {}
    for p in products:
        for rp in p.get("retailer_prices") or []:
            cc = str(rp.get("country") or "")
            if cc:
                by_country[cc] = by_country.get(cc, 0) + 1
            if cc == "GR":
                ret = str(rp.get("retailer") or "")
                if ret:
                    gr_chains[ret] = gr_chains.get(ret, 0) + 1
                lu = str(rp.get("last_updated") or "")[:10]
                if re.fullmatch(r"\d{4}-\d{2}-\d{2}", lu) and lu > newest_day:
                    newest_day = lu

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    snap_date = newest_day or now_utc.strftime("%Y-%m-%d")
    elapsed = round(time.time() - started, 1)
    log(f"done: {len(products)} unique products, snapshot={snap_date}, {requests_made} requests in {elapsed}s")
    log(f"GR chains ({len(gr_chains)}): {json.dumps(gr_chains, sort_keys=True)}")
    log(f"Countries ({len(by_country)}): {json.dumps(by_country, sort_keys=True)}")

    return {
        "date": snap_date,
        "fetched_at": now_utc.isoformat(),
        "source": API_BASE,
        "direct": True,
        "total": expected_total or len(products),
        "collected": len(products),
        "meta": {
            "requests": requests_made,
            "elapsed_s": elapsed,
            "gr_chains": gr_chains,
            "price_rows_by_country": by_country,
        },
        "products": products,
    }


def main():
    ap = argparse.ArgumentParser(description="Polite direct fetcher for posokanei.gov.gr public price observatory.")
    ap.add_argument("--out", required=True, help="Output JSON snapshot path")
    ap.add_argument("--delay", type=float, default=1.15, help="Minimum seconds between HTTP requests (honours robots.txt Crawl-delay)")
    ap.add_argument("--countries", default="all", help="Countries parameter (default: all)")
    ap.add_argument("--min-products", type=int, default=5000, help="Minimum unique products required")
    args = ap.parse_args()

    snap = fetch_snapshot(delay=args.delay, countries=args.countries, min_products=args.min_products)
    out_dir = os.path.dirname(os.path.abspath(args.out))
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(snap, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, args.out)
    log(f"wrote {args.out} ({os.path.getsize(args.out) / 1048576:.1f} MB)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        log("FAILED:", exc)
        sys.exit(1)
