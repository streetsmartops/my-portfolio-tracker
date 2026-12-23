"""Builds the tracker workbook (.xlsx) from the schema in src/Config.gs and a JSON file of rows.

Usage: node tools/schema.mjs > /tmp/schema.json
       python3 tools/build_workbook.py /tmp/schema.json rows.json out.xlsx
rows.json maps tab name to a list of objects keyed by column name. Upload the result to Google Drive to convert it to a Sheet.
"""
import json, re, sys
from datetime import datetime
from openpyxl import Workbook
from openpyxl.chart import PieChart, Reference
from openpyxl.styles import Alignment, Font as RawFont, PatternFill
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation

Font = lambda **k: RawFont(name='Calibri', **{'size': 11, **k})
schema, rows, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), sys.argv[3]
TABS, sample = schema['TABS'], rows.get('_sample', False)
FILL = {'input': 'DCE9F9', 'script': 'E7E7E7', 'view': 'FFF2CC'}
INR = r'[>=10000000]##\,##\,##\,##0.00;[>=100000]##\,##\,##0.00;#,##0.00'
ISO, bold = re.compile(r'^\d{4}-\d{2}-\d{2}$'), Font(bold=True)
FORMATS = {'units': '#,##0.######', 'quantity': '#,##0.######', 'units_left': '#,##0.######', 'price': '#,##0.00##', 'fx_on_date': '0.0000', 'fx_at_buy': '0.0000', 'market_rate': '0.0000',
           'average_cost': '#,##0.00', 'unit_cost': '#,##0.00', 'sell_price': '#,##0.00', 'gain': '#,##0.00', 'realised_gain': '#,##0.00', 'cost': '#,##0.00', 'income': '#,##0.00',
           'cost_inr': INR, 'realised_gain_inr': INR, 'gain_inr': INR}
LISTS = {'trade_type': schema['TRADE_TYPES'], 'asset_class': schema['ASSET_CLASSES'], 'currency': ['INR', 'USD']}
PORTFOLIO_LIST = 'Dashboard!$C$4:$J$4'  # follows Settings
WIDE = {'reason': 70, 'note': 48, 'raw_row': 42, 'name': 34, 'what': 58, 'source': 34, 'expected': 34, 'actual': 34, 'what it does': 80, 'flags': 30, 'applies_to': 34, 'asset_class': 22}

def cell_value(v):
    if isinstance(v, str) and ISO.match(v): return datetime.strptime(v, '%Y-%m-%d')
    return None if v == '' else v

wb = Workbook(); wb.remove(wb.active)
for name, t in TABS.items():
    ws = wb.create_sheet(name); ws.sheet_properties.tabColor = {'input': '3B78D8', 'script': '999999', 'view': 'F1C232'}[t['kind']]
    cols = t['columns'] + t.get('formulas', [])
    if not cols: continue
    ws.append(cols); ws.freeze_panes = 'A2'
    for i, c in enumerate(cols, 1):
        h = ws.cell(1, i); h.font = bold; h.fill = PatternFill('solid', fgColor=FILL[t['kind']])
        ws.column_dimensions[L(i)].width = WIDE.get(c, max(12, len(c) + 2))
    for r, row in enumerate(rows.get(name, []), 2):
        for i, c in enumerate(t['columns'], 1):
            v = cell_value(row.get(c))
            if v is None: continue
            x = ws.cell(r, i, v)
            if isinstance(v, datetime): x.number_format = 'dd mmm yyyy'
            elif c in FORMATS: x.number_format = FORMATS[c]
            if isinstance(v, str) and v[:1] in '=+@': x.data_type = 's'
    if t['kind'] == 'input':
        for c, allowed in LISTS.items():
            if c in t['columns']:
                a = L(t['columns'].index(c) + 1); dv = DataValidation(type='list', formula1='"%s"' % ','.join(allowed) if ',' not in ''.join(allowed) else None, allow_blank=True)
                if dv.formula1: ws.add_data_validation(dv); dv.add(f'{a}2:{a}5000')

        if 'portfolio' in t['columns']:
            a = L(t['columns'].index('portfolio') + 1); dv = DataValidation(type='list', formula1=PORTFOLIO_LIST, allow_blank=True); ws.add_data_validation(dv); dv.add(f'{a}2:{a}5000')

s = wb['Import_Staging']
for r, (label, value, hint) in enumerate([('Portfolio', rows['_portfolios'][0], 'Whose trades are these?'), ('Market', 'INDIA', 'INDIA or US'), ('Broker', '', 'For example Zerodha'),
        ('Date order', 'AUTO', 'AUTO, or DMY / MDY if AUTO cannot tell'), ('Paste the broker file at A6, header row first, then choose Tracker > Import pasted trades.', None, None)], 1):
    s.cell(r, 1, label).font = bold; s.cell(r, 2, value); s.cell(r, 3, hint)
for ref, allowed in (('B1', None), ('B2', ['INDIA', 'US']), ('B4', ['AUTO', 'DMY', 'MDY'])):
    dv = DataValidation(type='list', formula1='"%s"' % ','.join(allowed) if allowed else PORTFOLIO_LIST); s.add_data_validation(dv); dv.add(ref)
s.column_dimensions['A'].width = 16; s.column_dimensions['B'].width = 16

d = wb['Dashboard']; d.column_dimensions['A'].width = 30
d['A1'] = 'Portfolio Tracker' + (' (FAKE SAMPLE DATA)' if sample else ''); d['A1'].font = Font(bold=True, size=16)
d['A2'] = rows['_note']
MAX = 8  # portfolio columns, C to J; names come from the Settings cell, so changing it changes the Dashboard and the dropdowns
name_cell = lambda n: f'=TRIM(MID(SUBSTITUTE(VLOOKUP("portfolios",Settings!$A:$B,2,FALSE),",",REPT(" ",200)),{n * 200 + 1},200))'
for i, h in enumerate(['Cost still held, in INR', 'Total'] + [name_cell(n) for n in range(MAX)], 1):
    x = d.cell(4, i, h); x.font = bold; x.fill = PatternFill('solid', fgColor=FILL['view']); d.column_dimensions[L(i)].width = 30 if i == 1 else 18
col = lambda tab, c: f"{tab}!${L(TABS[tab]['columns'].index(c) + 1)}:${L(TABS[tab]['columns'].index(c) + 1)}"
def money(r, label, formula, strong=False):
    d.cell(r, 1, label).font = Font(bold=strong); d.cell(r, 2, f'=SUM(C{r}:J{r})').number_format = INR
    for i in range(3, 3 + MAX): d.cell(r, i, f'=IF({L(i)}$4="","",{formula(L(i))})').number_format = INR
for r, ac in enumerate(schema['ASSET_CLASSES'][:6], 5):
    money(r, ac, lambda c: f"SUMIFS({col('Holdings', 'cost_inr')},{col('Holdings', 'portfolio')},{c}$4,{col('Holdings', 'asset_class')},$A{r})")
money(11, 'Total cost held', lambda c: f'SUM({c}5:{c}10)', True)
money(12, 'Realised gain or loss (FIFO)', lambda c: f"SUMIFS({col('Holdings', 'realised_gain_inr')},{col('Holdings', 'portfolio')},{c}$4)", True)
r = 13
sev = col('Errors', 'severity')
for label, f in (('Rows to review', f'=COUNTIF({sev},"REVIEW")'), ('Rows rejected', f'=COUNTIF({sev},"REJECTED")'), ('Tests passed', f"=COUNTIF({col('Test_Results', 'result')},\"PASS\")&\" of \"&(COUNTA({col('Test_Results', 'result')})-1)")):
    r += 1; d.cell(r, 1, label); x = d.cell(r, 2, f); x.alignment = Alignment(horizontal='right')
pie = PieChart(); pie.title = 'Cost by asset class (INR)'; tc = 2
pie.add_data(Reference(d, min_col=tc, min_row=4, max_row=10), titles_from_data=True); pie.set_categories(Reference(d, min_col=1, min_row=5, max_row=10)); pie.height, pie.width = 9, 15
d.add_chart(pie, 'F14')
d['A19'] = 'How to add your data and trades'; d['A19'].font = Font(bold=True, size=14)
for r, step in enumerate(rows['_steps'], 20):
    a = d.cell(r, 1, step[0]); a.alignment = Alignment(vertical='top')
    if len(step) == 1:
        a.font = bold
        for c in range(1, 6): d.cell(r, c).fill = PatternFill('solid', fgColor=FILL['input'])
        d.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
        continue
    d.merge_cells(start_row=r, start_column=2, end_row=r, end_column=5)
    d.cell(r, 2, step[1]).alignment = Alignment(wrap_text=True, vertical='top'); d.row_dimensions[r].height = 16 * (-(-len(step[1]) // 80)) + 4
    if len(step) > 2: a.hyperlink = f"#'{step[2]}'!A1"; a.font = Font(color='1155CC', underline='single')

wb['Monthly_Tracker']['A1'] = 'The month by asset class grid comes in phase 4.'
guide = wb['README']; guide.column_dimensions['A'].width = 120
for i, line in enumerate(rows['_readme'], 1):
    guide.cell(i, 1, line).alignment = Alignment(wrap_text=True, vertical='top')
    if line.isupper() or i == 1: guide.cell(i, 1).font = bold
wb.active = 0; wb.save(out)
