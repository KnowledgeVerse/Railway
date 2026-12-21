import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getByRole } from '@testing-library/dom';
import { bootstrapApp } from '../../js/main.js';
import { loadDemoChart } from '../../js/modules/search.js';
import { railwayStore } from '../../js/state/store.js';
import { escapeHtml } from '../../js/utils/dom.js';

describe('Phase 7 QA, Security, Accessibility & Responsive Verification', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app-root" class="app-shell">
        <header id="app-header"></header>
        <main id="app-main">
          <section id="search-section"></section>
          <section id="dashboard-section"></section>
          <section id="date-availability-section" style="display: none;"></section>
          <section id="smart-journey-section" style="display: none;"></section>
          <section id="rake-section" style="display: none;"></section>
          <section id="coach-visualizer-section" style="display: none;"></section>
          <section id="vacant-table-section" style="display: none;"></section>
          <section id="route-timeline-section" style="display: none;"></section>
          <section id="planned-modules-section"></section>
        </main>
        <footer id="app-footer"></footer>
      </div>
      <div id="berth-drawer-root"></div>
    `;
    railwayStore.resetSession();
  });

  it('escapes HTML/XSS payloads safely', () => {
    const payload = `<script>alert("xss")</script>`;
    const escaped = escapeHtml(payload);
    expect(escaped).not.toContain('<script>');
    expect(escaped).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('closes Berth Details Drawer on Escape key press', () => {
    bootstrapApp(document);
    loadDemoChart('12393', 'PNBE');

    const berthCell = document.querySelector('[data-berth-no="3"]');
    berthCell.click();
    expect(getByRole(document.body, 'dialog')).toBeInTheDocument();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(railwayStore.getState().selectedBerth).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('contains responsive overflow-x protection and mobile bottom-sheet CSS rules', () => {
    const baseCss = readFileSync(path.resolve(process.cwd(), 'css/base.css'), 'utf8');
    const coachCss = readFileSync(path.resolve(process.cwd(), 'css/coach.css'), 'utf8');
    const tableCss = readFileSync(path.resolve(process.cwd(), 'css/table.css'), 'utf8');

    expect(baseCss).toContain('overflow-x: hidden');
    expect(coachCss).toContain('.coach-selector-scroll');
    expect(coachCss).toContain('.drawer-panel');
    expect(tableCss).toContain('.table-scroll');
  });
});
