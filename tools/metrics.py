#!/usr/bin/env python3
"""Turn the theme values this port depends on into tests/expected.json.

Every number in the JSON is read from the WinUI sources, so a test can compare the DOM against
the framework's own metric instead of a hand-copied duplicate. The map says which file and key
each value comes from; values that the theme defines as an alias to another resource are left
out and the component's own comment covers them.

Usage: tools/metrics.py [path to microsoft-ui-xaml] > tests/expected.json
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'microsoft-ui-xaml')

# name -> (file, key, kind)
KEYS = {
    'buttonPadding': ('controls/dev/CommonStyles/Button_themeresources.xaml', 'ButtonPadding', 'thickness'),
    'comboItemPadding': ('controls/dev/ComboBox/ComboBox_themeresources.xaml', 'ComboBoxItemThemePadding', 'thickness'),
    'comboMinHeight': ('controls/dev/ComboBox/ComboBox_themeresources.xaml', 'ComboBoxMinHeight', 'double'),
    'menuItemPadding': ('controls/dev/CommonStyles/MenuFlyout_themeresources.xaml', 'MenuFlyoutItemThemePadding', 'thickness'),
    'menuItemMargin': ('controls/dev/CommonStyles/MenuFlyout_themeresources.xaml', 'MenuFlyoutItemMargin', 'thickness'),
    'menuPresenterPadding': ('controls/dev/CommonStyles/MenuFlyout_themeresources.xaml', 'MenuFlyoutPresenterThemePadding', 'thickness'),
    'flyoutPadding': ('dxaml/xcp/dxaml/themes/generic.xaml', 'FlyoutContentThemePadding', 'thickness'),
    'flyoutMinWidth': ('dxaml/xcp/dxaml/themes/generic.xaml', 'FlyoutThemeMinWidth', 'double'),
    'flyoutMaxWidth': ('dxaml/xcp/dxaml/themes/generic.xaml', 'FlyoutThemeMaxWidth', 'double'),
    'flyoutMinHeight': ('dxaml/xcp/dxaml/themes/generic.xaml', 'FlyoutThemeMinHeight', 'double'),
    'tooltipPadding': ('controls/dev/CommonStyles/ToolTip_themeresources.xaml', 'ToolTipBorderPadding', 'thickness'),
    'tooltipMaxWidth': ('controls/dev/CommonStyles/ToolTip_themeresources.xaml', 'ToolTipMaxWidth', 'double'),
    'tooltipFontSize': ('controls/dev/CommonStyles/ToolTip_themeresources.xaml', 'ToolTipContentThemeFontSize', 'double'),
    'toggleMinWidth': ('controls/dev/CommonStyles/ToggleSwitch_themeresources.xaml', 'ToggleSwitchThemeMinWidth', 'double'),
    'toggleMargin': ('controls/dev/CommonStyles/ToggleSwitch_themeresources.xaml', 'ToggleSwitchPreContentMargin', 'double'),
    'listItemMinHeight': ('controls/dev/CommonStyles/ListViewItem_themeresources.xaml', 'ListViewItemMinHeight', 'double'),
    'tableRowMinHeight': ('controls/dev/TableView/TableView_themeresources.xaml', 'TableViewRowMinHeightMedium', 'double'),
    'tableCellPadding': ('controls/dev/TableView/TableView_themeresources.xaml', 'TableViewCellPaddingMedium', 'thickness'),
    'tabMinWidth': ('controls/dev/TabView/TabView_themeresources.xaml', 'TabViewItemMinWidth', 'double'),
    'tabMaxWidth': ('controls/dev/TabView/TabView_themeresources.xaml', 'TabViewItemMaxWidth', 'double'),
    'tabMinHeight': ('controls/dev/TabView/TabView_themeresources.xaml', 'TabViewItemMinHeight', 'double'),
    'tabPadding': ('controls/dev/TabView/TabView_themeresources.xaml', 'TabViewItemHeaderPaddingWithoutCloseButton', 'thickness'),
    'menuBarHeight': ('controls/dev/MenuBar/MenuBar_themeresources.xaml', 'MenuBarHeight', 'double'),
    'expanderMinHeight': ('controls/dev/Expander/Expander_themeresources.xaml', 'ExpanderMinHeight', 'double'),
    'expanderHeaderPadding': ('controls/dev/Expander/Expander_themeresources.xaml', 'ExpanderHeaderPadding', 'thickness'),
    'expanderContentPadding': ('controls/dev/Expander/Expander_themeresources.xaml', 'ExpanderContentPadding', 'thickness'),
    'expanderChevronButton': ('controls/dev/Expander/Expander_themeresources.xaml', 'ExpanderChevronButtonSize', 'double'),
    'infoBarMinHeight': ('controls/dev/InfoBar/InfoBar_themeresources.xaml', 'InfoBarMinHeight', 'double'),
    'infoBarPadding': ('controls/dev/InfoBar/InfoBar_themeresources.xaml', 'InfoBarContentRootPadding', 'thickness'),
    'infoBarIconMargin': ('controls/dev/InfoBar/InfoBar_themeresources.xaml', 'InfoBarIconMargin', 'thickness'),
    'infoBarCloseSize': ('controls/dev/InfoBar/InfoBar_themeresources.xaml', 'InfoBarCloseButtonSize', 'double'),
    'dialogMinWidth': ('controls/dev/CommonStyles/ContentDialog_themeresources.xaml', 'ContentDialogMinWidth', 'double'),
    'dialogMaxWidth': ('controls/dev/CommonStyles/ContentDialog_themeresources.xaml', 'ContentDialogMaxWidth', 'double'),
    'dialogPadding': ('controls/dev/CommonStyles/ContentDialog_themeresources.xaml', 'ContentDialogPadding', 'thickness'),
    'dialogButtonSpacing': ('controls/dev/CommonStyles/ContentDialog_themeresources.xaml', 'ContentDialogButtonSpacing', 'gridlength'),
    'tipMinWidth': ('controls/dev/TeachingTip/TeachingTip_themeresources.xaml', 'TeachingTipMinWidth', 'double'),
    'tipMaxWidth': ('controls/dev/TeachingTip/TeachingTip_themeresources.xaml', 'TeachingTipMaxWidth', 'double'),
    'tipMinHeight': ('controls/dev/TeachingTip/TeachingTip_themeresources.xaml', 'TeachingTipMinHeight', 'double'),
    'tipMaxHeight': ('controls/dev/TeachingTip/TeachingTip_themeresources.xaml', 'TeachingTipMaxHeight', 'double'),
    'breadcrumbChevronSize': ('controls/dev/Breadcrumb/BreadcrumbBar_themeresources.xaml', 'BreadcrumbBarChevronFontSize', 'double'),
    'breadcrumbChevronPadding': ('controls/dev/Breadcrumb/BreadcrumbBar_themeresources.xaml', 'BreadcrumbBarChevronPadding', 'thickness'),
    'pivotHeaderHeight': ('controls/dev/CommonStyles/Pivot_themeresources.xaml', 'PivotHeaderItemFontSize', 'double'),
    'pivotItemMargin': ('controls/dev/CommonStyles/Pivot_themeresources.xaml', 'PivotItemMargin', 'thickness'),
    'datePickerMinWidth': ('dxaml/xcp/dxaml/themes/generic.xaml', 'DatePickerThemeMinWidth', 'double'),
    'datePickerMaxWidth': ('dxaml/xcp/dxaml/themes/generic.xaml', 'DatePickerThemeMaxWidth', 'double'),
    'timePickerMinWidth': ('dxaml/xcp/dxaml/themes/generic.xaml', 'TimePickerThemeMinWidth', 'double'),
    'colorPickerMinWidth': ('controls/dev/ColorPicker/ColorPicker_themeresources.xaml', 'ColorPickerVerticalOrientationMinWidth', 'double'),
    'colorPickerMaxWidth': ('controls/dev/ColorPicker/ColorPicker_themeresources.xaml', 'ColorPickerVerticalOrientationMaxWidth', 'double'),
    # The ColorPicker's thumb is the slider's 18px circle (ColorPicker.xaml:506 binds
    # SliderHorizontalThumbWidth); ColorPickerSliderInnerThumbWidth is the 10px ellipse inside.
    'colorThumb': ('controls/dev/CommonStyles/Slider_themeresources.xaml', 'SliderHorizontalThumbWidth', 'double'),
    'sliderTrackHeight': ('controls/dev/CommonStyles/Slider_themeresources.xaml', 'SliderTrackThemeHeight', 'double'),
    'sliderHeight': ('controls/dev/CommonStyles/Slider_themeresources.xaml', 'SliderHorizontalHeight', 'double'),
    'sliderThumb': ('controls/dev/CommonStyles/Slider_themeresources.xaml', 'SliderHorizontalThumbWidth', 'double'),
    'sliderInnerThumb': ('controls/dev/CommonStyles/Slider_themeresources.xaml', 'SliderInnerThumbWidth', 'double'),
    'navCompactPane': ('controls/dev/NavigationView/NavigationView_themeresources.xaml', 'NavigationViewCompactPaneLength', 'double'),
    'navItemMinHeight': ('controls/dev/NavigationView/NavigationView_themeresources.xaml', 'NavigationViewItemOnLeftMinHeight', 'double'),
    'navItemMargin': ('controls/dev/NavigationView/NavigationView_themeresources.xaml', 'NavigationViewItemButtonMargin', 'thickness'),
    'titleBarCompact': ('controls/dev/TitleBar/TitleBar_themeresources.xaml', 'TitleBarCompactHeight', 'double'),
    'titleBarExpanded': ('controls/dev/TitleBar/TitleBar_themeresources.xaml', 'TitleBarExpandedHeight', 'double'),
    'titleBarIcon': ('controls/dev/TitleBar/TitleBar_themeresources.xaml', 'TitleBarIconMaxWidth', 'double'),
}


def numbers(value):
    return [float(part.strip()) for part in value.split(',')]


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else ROOT
    cache = {}
    out = {}
    for name, (path, key, kind) in KEYS.items():
        if path not in cache:
            cache[path] = open(os.path.join(root, path), encoding='utf-8').read()
        text = cache[path]
        if kind == 'double':
            match = re.search(r'<x:Double x:Key="%s">([^<]+)</x:Double>' % re.escape(key), text)
        elif kind == 'thickness':
            match = re.search(r'<Thickness x:Key="%s">([^<]+)</Thickness>' % re.escape(key), text)
        elif kind == 'gridlength':
            match = re.search(r'<GridLength x:Key="%s">([^<]+)</GridLength>' % re.escape(key), text)
        else:
            match = None
        if not match:
            continue
        raw = match.group(1).strip()
        out[name] = numbers(raw)[0] if kind == 'double' else (
            numbers(raw)[0] if kind == 'gridlength' else numbers(raw)
        )
    json.dump(out, sys.stdout, indent=2, sort_keys=True)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main()
