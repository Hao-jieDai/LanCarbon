"""Regenerate the synthetic chart regression with python-pptx (no user material)."""
from pathlib import Path
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE
from pptx.util import Inches
from lxml import etree

C = 'http://schemas.openxmlformats.org/drawingml/2006/chart'
A = 'http://schemas.openxmlformats.org/drawingml/2006/main'


def node(name, **attributes):
    return etree.Element('{%s}%s' % (C, name), **{k: str(v) for k, v in attributes.items()})


def replace(parent, name, element):
    existing = parent.find('{%s}%s' % (C, name))
    if existing is not None:
        parent.replace(existing, element)
    else:
        parent.append(element)


prs = Presentation()
prs.slide_width, prs.slide_height = Inches(10), Inches(6)
for index, values in enumerate(([34.125, 19.75, 42.5], [-.2, .35, .6])):
    data = CategoryChartData()
    data.categories = ['Alpha', 'Beta', 'Gamma']
    data.add_series('Survey' if index == 0 else 'Rate', values)
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    chart = slide.shapes.add_chart(XL_CHART_TYPE.LINE_MARKERS if index == 0 else XL_CHART_TYPE.COLUMN_CLUSTERED,
                                   Inches(1), Inches(.5), Inches(8), Inches(5), data).chart
    chart.has_legend = index == 1
    root = chart._chartSpace
    inner = root.find('{%s}chart' % C)
    plot = inner.find('{%s}plotArea' % C)
    layout, manual = node('layout'), node('manualLayout')
    for name, value in [('layoutTarget', 'inner'), ('xMode', 'edge'), ('yMode', 'edge'),
                        ('x', .2), ('y', .1), ('w', .7), ('h', .7)]:
        manual.append(node(name, val=value))
    layout.append(manual)
    replace(plot, 'layout', layout)
    axis = plot.find('{%s}valAx' % C)
    scaling = axis.find('{%s}scaling' % C)
    scaling.append(node('min', val=0 if index == 0 else -.5))
    scaling.append(node('max', val=90 if index == 0 else 1))
    replace(axis, 'majorUnit', node('majorUnit', val=22.5 if index == 0 else .5))
    replace(axis, 'crossBetween', node('crossBetween', val='between'))
    replace(axis, 'numFmt', node('numFmt', formatCode='General' if index == 0 else '0%', sourceLinked=0))
    series = plot.find('.//{%s}ser' % C)
    if index == 0:
        marker = node('marker')
        marker.append(node('symbol', val='circle'))
        marker.append(node('size', val=5))
        replace(series, 'marker', marker)
    labels = node('dLbls')
    labels.append(node('numFmt', formatCode='0.00' if index == 0 else '0.0%', sourceLinked=0))
    labels.append(etree.fromstring(f'''<c:txPr xmlns:c="{C}" xmlns:a="{A}"><a:bodyPr/><a:lstStyle/><a:p><a:pPr>
        <a:defRPr sz="1600"><a:solidFill><a:srgbClr val="008000"/></a:solidFill><a:latin typeface="Times New Roman"/>
        <a:ea typeface="SimSun"/></a:defRPr></a:pPr><a:endParaRPr/></a:p></c:txPr>'''))
    labels.append(node('dLblPos', val='t' if index == 0 else 'outEnd'))
    labels.append(node('showVal', val=1))
    replace(series, 'dLbls', labels)
    if index == 1:
        legend = inner.find('{%s}legend' % C)
        replace(legend, 'legendPos', node('legendPos', val='b'))
prs.save(Path(__file__).with_name('chart-properties.pptx'))
