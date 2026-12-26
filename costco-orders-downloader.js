/*
 * Costco.ca Orders Downloader
 * ------------------------------------------------------------
 * Usage:
 *   1. Sign in to costco.ca in Chrome and open Account -> Orders & Purchases.
 *   2. Click the Warehouse tab. If asked to Verify Membership, complete it
 *      until the receipt list is visible. Do not reload the page afterwards.
 *   3. Open the DevTools Console (Cmd+Option+J on macOS, Ctrl+Shift+J on
 *      Windows/Linux), paste this entire file and press Enter.
 *   4. Wait for it to finish (about 2-3 seconds per receipt). The browser
 *      then downloads:
 *        costco-orders.json        all raw data
 *        costco-receipts.csv       one row per warehouse receipt
 *        costco-receipt-items.csv  one row per receipt item
 *        costco-online-orders.csv  one row per online order item (no item
 *                                  prices; Costco does not provide them)
 *
 * How it works: the script never builds its own requests. It operates the
 * page's period filter, pagination and "View Receipt" buttons, and records
 * the responses the page itself receives. Run `costcoDL.stop = true` to stop;
 * paste the script again, without reloading, to resume.
 *
 * SPDX-License-Identifier: MIT
 */
(async () => {
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const DL = (window.costcoDL = window.costcoDL || { cap: [], lists: {}, details: {}, online: {}, log: [] });
  DL.stop = false;

  // Record responses to the order API requests made by the page itself
  if (!DL.hooked) {
    DL.hooked = true;
    const P = XMLHttpRequest.prototype, op = P.open, se = P.send;
    P.open = function (m, u) { this.__u = String(u); return op.apply(this, arguments); };
    P.send = function (b) {
      this.addEventListener('load', () => {
        if (!/graphql/i.test(this.__u)) return;
        let t = '';
        try { t = this.responseType === '' || this.responseType === 'text' ? this.responseText : JSON.stringify(this.response); } catch (e) {}
        let data = null;
        try { data = JSON.parse(t).data; } catch (e) {}
        DL.cap.push({ status: this.status, data, text: data ? '' : t.slice(0, 300) });
      });
      return se.apply(this, arguments);
    };
  }

  const say = (m) => { DL.log.push(m); console.log('[costcoDL] ' + m); };
  const vis = (e) => e && e.offsetParent !== null;
  const mainText = () => document.querySelector('main').innerText;
  const select = () => document.querySelector('main select');
  const mainButtons = () => [...document.querySelectorAll('main button')];
  const byLabel = (l) => mainButtons().find((b) => b.getAttribute('aria-label') === l);
  const receiptButtons = () => mainButtons().filter((b) => /View (Return )?Receipt/.test(b.textContent));
  const pageInfo = () => (mainText().match(/Showing (\d+) - (\d+) of (\d+)/) || []).slice(1).map(Number);

  const waitCap = async (n, tries = 40) => { let k = 0; while (DL.cap.length === n && k++ < tries) await W(400); return DL.cap[n]; };
  const closeDialog = async () => {
    for (let i = 0; i < 10; i++) {
      const b = [...document.querySelectorAll('button')].filter(vis)
        .find((b) => (b.getAttribute('aria-label') || b.textContent.trim()) === 'Close');
      if (!b) return;
      b.click(); await W(400);
    }
  };
  const clickTab = async (name) => {
    const t = [...document.querySelectorAll('[role=tab],button')].find((e) => e.textContent.trim() === name);
    if (!t) throw new Error('Tab not found: ' + name);
    const n = DL.cap.length; t.click(); await waitCap(n, 20); await W(2000);
    return DL.cap.slice(n);
  };
  const choosePeriod = async (v) => {
    const s = select(), n = DL.cap.length;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, v);
    s.dispatchEvent(new Event('change', { bubbles: true }));
    await waitCap(n); await W(2000);
    return DL.cap.slice(n);
  };

  try {
    // ---------- Warehouse receipts ----------
    let first = await clickTab('Warehouse');
    if (/Verify Membership/.test(mainText())) throw new Error('Complete Verify Membership on the Warehouse tab first');
    const periods = [...select().options].map((o) => o.value);

    for (const v of periods) {
      if (DL.stop) break;
      if (!DL.lists[v]) {
        const caps = select().value === v && first.length ? first : await choosePeriod(v);
        first = [];
        const hit = caps.find((c) => c.data && c.data.receiptsWithCounts);
        if (!hit) { say(v + ': failed to read the receipt list ' + JSON.stringify(caps.map((c) => c.status + ' ' + c.text))); break; }
        DL.lists[v] = hit.data.receiptsWithCounts;
      } else if (select().value !== v) {
        await choosePeriod(v);
      } else if (byLabel('Go to page 1')) { byLabel('Go to page 1').click(); await W(1500); }

      const list = DL.lists[v].receipts;
      const got = () => list.filter((r) => DL.details[r.transactionBarcode]).length;
      if (got() < list.length) {
        for (let guard = 0; guard < 50 && !DL.stop; guard++) {
          const count = receiptButtons().length;
          for (let i = 0; i < count && !DL.stop; i++) {
            const n = DL.cap.length;
            receiptButtons()[i].click();
            const x = await waitCap(n);
            const recs = x && x.data && x.data.receiptsWithCounts && x.data.receiptsWithCounts.receipts;
            if (!recs) { say(v + ': failed to read receipt details ' + (x ? x.status + ' ' + x.text : 'no response') + '; stopped'); DL.stop = true; break; }
            for (const r of recs) DL.details[r.transactionBarcode] = r;
            await W(500); await closeDialog(); await W(700 + Math.random() * 600);
          }
          const [, b, t] = pageInfo();
          const next = byLabel('Go to next page');
          if (!t || b >= t || !next || next.disabled) break;
          next.click(); await W(1500);
        }
      }
      say(v + ': receipts ' + got() + '/' + list.length);
    }

    // ---------- Online orders ----------
    if (!DL.stop) {
      let caps = await clickTab('Online');
      for (const v of [...select().options].map((o) => o.value)) {
        if (DL.stop) break;
        if (!(select().value === v && caps.length)) caps = await choosePeriod(v);
        const orders = {};
        let total = 0;
        for (let guard = 0; guard < 50; guard++) {
          for (const c of caps) {
            const g = c.data && c.data.getOnlineOrders;
            for (const pg of [].concat(g || [])) {
              total = pg.totalNumberOfRecords || total;
              for (const o of pg.bcOrders || []) orders[o.orderHeaderId || o.orderNumber] = o;
            }
          }
          const next = byLabel('Go to next page');
          if (!next || next.disabled) break;
          const n = DL.cap.length; next.click(); await waitCap(n, 20); await W(1500);
          caps = DL.cap.slice(n);
          if (!caps.length) break;
        }
        DL.online[v] = { totalNumberOfRecords: total, orders: Object.values(orders) };
        say(v + ': online orders ' + Object.keys(orders).length + ' (site count: ' + total + ')');
        caps = [];
      }
    }
  } catch (e) {
    say('Error: ' + e.message);
  }

  // ---------- Export ----------
  const receipts = Object.values(DL.details).sort((a, b) => String(b.transactionDateTime).localeCompare(String(a.transactionDateTime)));
  const listed = Object.values(DL.lists).flatMap((l) => l.receipts);
  const missing = listed.filter((r) => !DL.details[r.transactionBarcode]);
  const onlineOrders = Object.values(DL.online).flatMap((p) => p.orders);

  const csv = (rows) => '\ufeff' + rows.map((r) => r.map((c) => {
    const s = c == null ? '' : String(c);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n');
  const save = (name, text, type) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };

  save('costco-orders.json', JSON.stringify({
    exportedAt: new Date().toISOString(),
    receiptLists: DL.lists, receipts, onlineOrdersByPeriod: DL.online,
    missingReceiptDetails: missing, log: DL.log,
  }, null, 2), 'application/json');
  await W(800);
  save('costco-receipts.csv', csv([
    ['date_time', 'warehouse', 'type', 'transaction_type', 'barcode', 'item_count', 'subtotal', 'taxes', 'total', 'tenders'],
    ...receipts.map((r) => [r.transactionDateTime, r.warehouseName, r.receiptType, r.transactionType, r.transactionBarcode,
      r.totalItemCount, r.subTotal, r.taxes, r.total,
      (r.tenderArray || []).map((t) => t.tenderDescription + ' ' + t.amountTender).join('; ')]),
  ]), 'text/csv');
  await W(800);
  save('costco-receipt-items.csv', csv([
    ['date_time', 'warehouse', 'transaction_type', 'barcode', 'item_number', 'description', 'description_2', 'units', 'amount', 'unit_price', 'tax_flag', 'department', 'fuel_litres', 'fuel_grade'],
    ...receipts.flatMap((r) => (r.itemArray || []).map((i) => [r.transactionDateTime, r.warehouseName, r.transactionType, r.transactionBarcode,
      i.itemNumber, i.itemDescription01, i.itemDescription02, i.unit, i.amount, i.itemUnitPriceAmount, i.taxFlag,
      i.itemDepartmentNumber, i.fuelUnitQuantity, i.fuelGradeDescription])),
  ]), 'text/csv');
  await W(800);
  save('costco-online-orders.csv', csv([
    ['order_date', 'order_number', 'order_status', 'order_total', 'item_number', 'description', 'item_status', 'shipping_type', 'carrier', 'tracking_number', 'delivered_date'],
    ...onlineOrders.flatMap((o) => (o.orderLineItems && o.orderLineItems.length ? o.orderLineItems : [{}]).map((l) => {
      const s = [].concat(l.shipment || [])[0] || {};
      return [o.orderPlacedDate, o.orderNumber, o.status, o.orderTotal, l.itemNumber, l.itemDescription, l.status,
        l.shippingType, s.carrierName, s.trackingNumber, s.deliveredDate];
    })),
  ]), 'text/csv');

  say('Done: receipts ' + receipts.length + '/' + listed.length + ', online orders ' + onlineOrders.length +
    (missing.length ? '; missing details for ' + missing.length + ' receipt(s) (run again to resume)' : ''));
})();
