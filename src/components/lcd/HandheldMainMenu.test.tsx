import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HandheldMainMenu } from './HandheldMainMenu';

describe('shared handheld menu', () => {
  it('keeps the game menu header, featured item, rows and actions in order', () => {
    const html=renderToStaticMarkup(<HandheldMainMenu header={<span>标题</span>} featured={<button>焦点</button>} footer={<button>返回</button>}><div className="menu-row is-4">第一排</div><div className="menu-row is-3">第二排</div></HandheldMainMenu>);
    expect(html).toContain('class="lcd-submenu"');
    expect(html).toContain('class="lcd-submenu-head"');
    expect(html).toContain('class="menu-rows-wrap"');
    expect(html.indexOf('标题')).toBeLessThan(html.indexOf('焦点'));
    expect(html.indexOf('焦点')).toBeLessThan(html.indexOf('第一排'));
    expect(html.indexOf('第二排')).toBeLessThan(html.indexOf('返回'));
  });
});
