import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-table-view-group`: the header band TableViewSource.GroupBy interleaves over its rows.
 *
 * TableView.xaml:575-749 owns the chrome and the chevron (PART_ExpanderGutter 12px wide,
 * TableViewGroupExpanderSpacing 4, glyph E76C collapsed / E70D expanded at FontSize 12); the
 * content is KeyText plus the ItemCountText "(n)" at spacing 8 (TableView.xaml:603-614). The
 * density metrics come from TableView_themeresources.xaml:59-69 (min height 24/32/40, padding
 * 4,2,12,2 / 4,6,12,6 / 4,10,12,10, text padding 0,1,0,3 / 0,5,0,7 / 0,9,0,11) and the
 * brushes from TabularSurfaces_themeresources.xaml:86-95. The whole band is the toggle target --
 * no inner Button (TableViewGroupHeader.h) -- and a focused band answers Enter/Space to toggle
 * and Right/Left to expand or collapse, matching TreeViewItem.
 */
@customElement("winui-table-view-group")
export class WinUITableViewGroup extends WinUIElement {
  /** The identity rows reference through their data-group. */
  @property({ attribute: "group-id" }) groupId = "";
  /** The group key as TableViewGroupInfo.KeyText publishes it. */
  @property() key = "";
  @property({ type: Number, attribute: "item-count" }) itemCount = 0;
  /* RowExpansionModel.cpp:80 -- m_defaultExpanded starts true, so every group opens. */
  @property({ type: Boolean, reflect: true }) expanded = true;

  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: flex;
        align-items: center;
        box-sizing: border-box;
        min-height: var(--table-group-min-height, 32px);
        padding: var(--table-group-padding, 6px 12px 6px 4px);
        border-bottom: 1px solid var(--winui-divider);
        font-size: 14px;
        color: var(--winui-text-primary);
        cursor: default;
      }
      /* The pointer fill insets by TableViewGroupHeaderInteractionMargin 0,2,0,2
         (TableView.xaml:9); the grid line below stays on the band's own edge. */
      :host::before {
        content: "";
        position: absolute;
        inset-block: 2px;
        border-radius: 4px;
        background: transparent;
        pointer-events: none;
      }
      :host(:hover)::before {
        background: var(--winui-subtle-fill-secondary);
      }
      :host(:active)::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      :host(:focus-visible) {
        outline: 1px solid var(--winui-accent);
        outline-offset: -1px;
      }
      .gutter {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 12px;
        margin-inline-end: 4px;
        /* The expander FontIcon is 12px while the band text is the 14px cell size
           (TableView.xaml:721-726, TableView_themeresources.xaml:21). */
        font-size: 12px;
        color: inherit;
      }
      .content {
        display: flex;
        gap: 8px;
        min-width: 0;
        padding: var(--table-group-text-padding, 5px 0 7px 0);
      }
      .key {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* The count text sits at TextFillColorSecondary over TextFillColorPrimary, which the
         surface dictionary spells as an opacity (TabularSurfaces_themeresources.xaml:93,151).
         HighContrast puts it back at full strength (:206). */
      .count {
        flex: none;
        opacity: var(--winui-tabular-group-count-opacity, 0.7);
      }
      @media (forced-colors: active) {
        .count {
          opacity: 1;
        }
      }
    `,
  ];

  protected override render() {
    return html`
      <span class="gutter" aria-hidden="true">
        ${
          /* NotExpandable hides only the chevron; the gutter keeps its width so content stays
             aligned (TableView.xaml:684-693). */
          this.itemCount > 0
            ? unsafeSVG(iconMarkup(this.expanded ? "ChevronDown" : "ChevronRight"))
            : null
        }
      </span>
      <span class="content">
        <span class="key">${this.key}</span>
        <span class="count">(${this.itemCount})</span>
      </span>
    `;
  }

  protected override firstUpdated() {
    this.setAttribute("tabindex", "0");
    this.setAttribute("role", "button");
    this.addEventListener("click", this.toggle);
    this.addEventListener("keydown", this.onKeyDown);
    this.syncAria();
  }

  protected override updated() {
    this.syncAria();
  }

  private syncAria() {
    this.setAttribute("aria-expanded", String(this.expanded));
    this.setAttribute("aria-label", `${this.key} (${this.itemCount})`);
  }

  private toggle = () => {
    this.expanded = !this.expanded;
    this.dispatchEvent(new CustomEvent("expand-change", { bubbles: true, composed: true }));
  };

  /* TableViewGroupHeader::OnKeyDown -- keyboard parity with the pointer toggle. */
  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      this.toggle();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      this.expanded = true;
      this.dispatchEvent(new CustomEvent("expand-change", { bubbles: true, composed: true }));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.expanded = false;
      this.dispatchEvent(new CustomEvent("expand-change", { bubbles: true, composed: true }));
    } else {
      return;
    }
    /* The band answers these itself; the view's row navigation must not also move. */
    event.stopPropagation();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-table-view-group": WinUITableViewGroup;
  }
}
