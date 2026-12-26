#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Convert costco-orders.json to CSV. Usage: python3 make-csv.py [costco-orders.json]"""
import csv, json, sys
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'costco-orders.json', encoding='utf-8'))
R = d['receipts']
def w(name, head, rows):
    with open(name, 'w', newline='', encoding='utf-8-sig') as f:
        c = csv.writer(f); c.writerow(head); c.writerows(rows)
    print(name, len(rows))
w('costco-receipts.csv',
  ['date_time','warehouse','type','transaction_type','barcode','item_count','subtotal','taxes','total','tenders'],
  [[r.get('transactionDateTime'), r.get('warehouseName'), r.get('receiptType'), r.get('transactionType'),
    r.get('transactionBarcode'), r.get('totalItemCount'), r.get('subTotal'), r.get('taxes'), r.get('total'),
    '; '.join(f"{t.get('tenderDescription')} {t.get('amountTender')}" for t in r.get('tenderArray') or [])] for r in R])
w('costco-receipt-items.csv',
  ['date_time','warehouse','transaction_type','barcode','item_number','description','description_2','units','amount','unit_price','tax_flag','department','fuel_litres','fuel_grade'],
  [[r.get('transactionDateTime'), r.get('warehouseName'), r.get('transactionType'), r.get('transactionBarcode'),
    i.get('itemNumber'), i.get('itemDescription01'), i.get('itemDescription02'), i.get('unit'), i.get('amount'),
    i.get('itemUnitPriceAmount'), i.get('taxFlag'), i.get('itemDepartmentNumber'), i.get('fuelUnitQuantity'),
    i.get('fuelGradeDescription')] for r in R for i in r.get('itemArray') or []])
rows = []
for p in d['onlineOrdersByPeriod'].values():
    for o in p['orders']:
        for l in o.get('orderLineItems') or [{}]:
            s = (l.get('shipment') or [{}])
            s = s[0] if isinstance(s, list) else s
            rows.append([o.get('orderPlacedDate'), o.get('orderNumber'), o.get('status'), o.get('orderTotal'),
                         l.get('itemNumber'), l.get('itemDescription'), l.get('status'), l.get('shippingType'),
                         s.get('carrierName'), s.get('trackingNumber'), s.get('deliveredDate')])
rows.sort(key=lambda r: str(r[0]), reverse=True)
w('costco-online-orders.csv',
  ['order_date','order_number','order_status','order_total','item_number','description','item_status','shipping_type','carrier','tracking_number','delivered_date'], rows)
