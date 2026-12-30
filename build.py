"""Compute aggregate counts locally from the published BPI Challenge 2019 log."""
from collections import Counter
import gzip, hashlib, sys
from pathlib import Path
from xml.etree import ElementTree as ET

SHA = "43edc7abe7b53c75f53f91b6720ba20878de8a3216b5202ae22a0442b92e9c9a"
GR, IR = 'Record Goods Receipt', 'Record Invoice Receipt'
CG, CI = 'Cancel Goods Receipt', 'Cancel Invoice Receipt'
LABELS = {GR:'收货登记', IR:'收票登记', CG:'收货冲销', CI:'收票冲销',
          'Create Purchase Order Item':'创建采购行', 'Vendor creates invoice':'供应商开票',
          'Clear Invoice':'清账', 'Remove Payment Block':'解除付款冻结'}
def scan(path):
    orders, rows, counts = set(), set(), Counter()
    with path.open('rb') as stream:
        if hashlib.file_digest(stream,'sha256').hexdigest() != SHA:
            raise ValueError('Expected the unmodified published XES gzip file.')
        stream.seek(0)
        with gzip.open(stream) as packed:
            reader = ET.iterparse(packed, events=('start','end'))
            _, root = next(reader)
            for phase, node in reader:
                if phase != 'end' or node.tag != 'trace':
                    continue
                info = {x.get('key'):x.get('value') for x in node if x.tag!='event'}
                po = info['Purchasing Document']
                key = (po,info['Item'])
                if key in rows:
                    raise ValueError('Repeated trace')
                rows.add(key)
                orders.add(po)
                hit = Counter()
                for event in node.iterfind('event'):
                    counts['events'] += 1
                    for field in event:
                        if field.get('key')=='concept:name':
                            label=field.get('value')
                            if label in LABELS:
                                hit[LABELS[label]]+=1
                            break
                multi = hit[LABELS[GR]]>1 or hit[LABELS[IR]]>1
                cancel = hit[LABELS[CG]]+hit[LABELS[CI]]>0
                counts['multi'] += multi
                counts['cancel'] += cancel
                counts['both'] += multi and cancel
                node.clear()
                root.clear()
    counts.update(orders=len(orders),rows=len(rows))
    return dict(counts)

if __name__ == '__main__':
    print(scan(Path(sys.argv[1])))
