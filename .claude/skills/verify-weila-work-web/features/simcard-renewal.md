# SIM card renewal (流量卡)

## Sub-features

- Workbench page `/workbench/simcard`, owner only. The cards table is paged on the server, ten rows per page, through `corp/simcard/get-simcard-list` with a `type` filter. Three count tiles switch the filter: 待续费 (`type` 0), 本月到期 (`type` 1), 已过期 (`type` 2). Each tile count is its own `size=1` request.
- A search box finds a card by ICCID, IMEI or IMSI through `corp/simcard/search-simcard`. The match is exact and the results are not paged.
- The orders tab is paged on the server through `corp/simcard/get-renew-order-list`. Every renewal order shows its payment status and charge status.
- 续费 opens a dialog that creates a renewal order, fetches a WeChat Native QR code, and polls `corp/simcard/get-renew-order` for that one order every 2 seconds until it is paid, closed or 5 minutes pass. The dialog shows the amount with a localized currency name (`元` / `CNY`) looked up from the order's `currency` code.
- Selection works at three levels: one row, the current page (the table header checkbox on desktop, `全选本页` above the cards on mobile), and every row of the active view (the toolbar `全选`). Select-all loads the rows through `get-simcard-list` with `size=100` pages; for orders it reads `corp/simcard/get-all-renew-order`.
- Each tab exports selected rows to an Excel `.xlsx` file from a row cache, with no extra request. Clicking 导出 with nothing selected opens a confirmation modal that offers to export every row of the active view. ICCIDs and IMEIs stay text cells, amounts are numbers with two decimals, and the status cells follow the UI locale.
- Both refresh buttons show a success toast when the request succeeds and nothing extra when it fails.

## How to get to it (user POV)

Log in as the enterprise owner, open 工作台 in the sidebar, and click 流量卡.

## Driving it with ego-browser

Run `../simcard-flow.sh <mock|real> [base_url]` with `WEILA_SIMCARD_ACCOUNT` and `WEILA_SIMCARD_PASSWORD` set to an owner account. It logs in through `driver.ensureLogin`, drives every flow, writes screenshots, `assertions.log` and `requests.txt` to `/tmp/weila-simcard-verify/<mode>/`, and exits 0 only when every assertion passes.

- `mock` needs a dev server started with `WEILA_SIMCARD_MOCK=1`. The mock in `apps/website/mock/simcard-mock.ts` answers the seven SIM card routes with twenty-six cards across three pages and fourteen orders across two pages. The first eight cards carry the renewal outcomes (paid, paid with a late charge, closed, never paid, `42012`, `42011`); the rest fill the pages. Card dates are anchored to the end of the month so the 本月到期 tile keeps two cards on any day. `POST /__simcard-mock/reset` restores that state. 139 assertions cover the list requests, the tile counts, paging, cross-page selection, search, every renewal outcome, single-order polling, the exports, the export-all prompt, the select-all loading state, the mobile layout at 390×844, the non-owner 403 guard, the English locale and a no-selection table regression.
- `real` needs a plain dev server. The owner test corp on 106 has five real cards (2026-12-02), so the 18 assertions read real rows without writing anything: the list request, the tile counts, a real ICCID search and a one-row export.

## End state that proves it works

- The first cards request is `get-simcard-list?page=0&size=10`, and three `size=1` requests give the tile counts.
- Each renewal assertion checks the ICCID in the `create-renew-order` body, not only that a dialog appeared.
- Payment polling sends `get-renew-order` with the order number and does not reload the order list.
- Each export assertion reads the saved `.xlsx` with `unzip -p`: the file name, the shared strings and the sheet's row count. The orders export must contain `<v>36</v>` so the amount is a number, and the cards export must contain an ICCID in the shared strings so it is a text cell.
- `requests.txt` lists every tracked request with its page and size.

## Gotchas

- `UiTabPane` keeps both panes mounted, so the hidden tab's table and pager are in the DOM. Scope row, checkbox and pager selectors to `.ui-tab-pane[data-selected]`.
- The app-wide vue-query `staleTime` is 60 seconds. The orders query sets `staleTime: 0` so opening its tab always refetches. A refetch on a disabled query still sends a request, so the cards refresh only refetches the search query while searching.
- With server paging, "every row selected" compares the selected key count with the server `count`. Comparing against the rows on screen makes a full page look like select-all.
- Under mobile emulation `page.click` scrolls with wheel input and then clicks at stale coordinates. On the mobile cards it renewed the card above the one that was clicked. Scroll the target into view, then click through `page.cdp('Input.dispatchMouseEvent')` at its centre.
- On 106 (2026-12-02) `get-all-simcards` ignores `type`, and the paged order `count` disagrees with the unpaginated list. The page never calls the former. Its page loop stops on an empty page as well as on `count`, and orders use the unpaginated list.
- `get-renew-order` returns `errcode 1024 订单不存在` for an unknown or missing order number (106, 2026-12-03). Polling treats any throw as "no row this tick" and keeps polling.
- The real `pay/create-wechat-native-order` accepts a fake `order_no` and returns a real `code_url`. Never probe it with fake data. Mock it.
- Do not pay a real order on 106. On 2026-12-03 a real scan payment of 1 分 left its order at `status` 0, so the payment callback does not reach the 106 order. The page polls the right status and waits until the 5 minute timeout. The backend confirmed this is a 106 environment problem.
- The export-all prompt is a `UiModal` named by its title `导出全部`. In English the shared cancel copy is the lowercase `cancel`.
- The orders select-all button uses the same `selecting` state as the cards: while the request is held, `UiButton` shows its spinner and disables the button. The flow arms a CDP pause on `get-all-renew-order`, asserts `.ui-btn-loading`, `disabled` and `.ui-btn-spinner`, then releases it and asserts that all fourteen orders are selected and the spinner is gone.
- The latest `get-simcard-list` request is usually a `size=1` count. Pick the `size=10` request when asserting page and size.
