# FoodScan 111.1.0: the new first screen for everybody

111.0.0 showed the new first screen ("Which one should I take?", three real packs, "who is it for?") only to somebody new. A person who had used the app before still got the first screen of 110, so for them nothing seemed to have changed.

**Changed**
- `assets/fs-home-v118.js`: the shelf is there for everybody. Below it, people who came back keep their list, their day, what they usually buy and what they looked at.
- The section "What should we watch for you?" is gone from the start page: the buttons on the shelf set the same choices. They are also still under Me.
- `assets/fs-v118.css`: two boxes use the full width on a computer.

**Not changed:** grades, better choices, the allergy file, prices, addresses, saved data.

These two files are only loaded as part of the packed folder (`assets/b-d3d798379e/`), which has a new address. The folder of 111.0.0 (`assets/b-1ee5ade71c/`) stays for open tabs.

**Going back:** Cloudflare Pages, Deployments, the 111.0.0 deployment, "Rollback to this deployment"; then revert the pull request.
