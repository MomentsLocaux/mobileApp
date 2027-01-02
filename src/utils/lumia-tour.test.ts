import assert from 'node:assert/strict';
import test from 'node:test';
import { expressTour, tourStillFrame, buildLumiaTourSteps, tourPanelBounds, LUMIA_TOUR_TARGET_RADIUS } from '../constants/lumiaTour';

test('the tour only visits enabled tabs, header actions and dashboard controls', () => {
  for (const isProfessionnel of [false, true]) {
    for (const dashboard of [false, true]) {
      for (const lumiaChat of [false, true]) {
        const steps = buildLumiaTourSteps({ isProfessionnel, dashboard, lumiaChat });
        const ids = steps.map((item) => item.id);
        assert.equal(ids[0], 'welcome');
        assert.equal(ids.includes('like'), !isProfessionnel);
        assert.equal(new Set(ids).size, steps.length);
        assert.equal(ids.includes('widgets'), dashboard);
        assert.equal(ids.includes('hideEvent'), !isProfessionnel);
        if (!isProfessionnel) assert.match(steps.find(step => step.id === 'favorites')!.body, /Masqués/);
        assert.equal(ids.includes('headerChat'), lumiaChat && !isProfessionnel);
        const header = ids.filter(id => id.startsWith('header'));
        assert.deepEqual(header, isProfessionnel ? [] : [
          ...(lumiaChat ? ['headerChat'] : []), 'headerNotifications', 'headerProfile',
        ]);
        const agenda = ids.filter(id => id.startsWith('agenda') || id === 'favorites');
        assert.deepEqual(agenda, isProfessionnel ? [] : ['agendaMoments', 'agendaCalendar', 'agendaFollowing', 'favorites']);
        assert.equal(ids.includes('proposals'), !isProfessionnel);
        assert.equal(ids[ids.indexOf('map') + 1], 'searchViews');
        assert.equal(steps.at(-1)?.id, 'closing');
        if (!dashboard) assert.ok(steps.every((step) => !step.body.includes('widget')));
      }
    }
  }
});

test('the message avoids the system bars, the active control and invalid measurements', () => {
  const control = { x: 16, y: 210, width: 288, height: 48 };
  const widget = tourPanelBounds(568, 20, 0, control);
  assert.ok(widget.top > control.y + control.height);
  const tab = tourPanelBounds(844, 59, 34, { ...control, y: 745 });
  assert.ok(844 - tab.bottom < 745);
  assert.ok(tab.top > 59);
  assert.deepEqual(tourPanelBounds(568, 20, 0, { ...control, y: -400 }), { top: 32, bottom: 12 });
});

test('the compact search switch stays above the Lumia message on a narrow phone', () => {
  const switchRect = { x: 224, y: 48, width: 88, height: 44 };
  assert.equal(LUMIA_TOUR_TARGET_RADIUS.searchViews, switchRect.height / 2);
  const bounds = tourPanelBounds(568, 44, 20, switchRect);
  assert.ok(bounds.top > switchRect.y + switchRect.height);
});

test('all Lumia chapters stay inside the tour and never request an external target or route', () => {
  const steps = buildLumiaTourSteps({ isProfessionnel: false, dashboard: true, lumiaChat: true });
  const ids = steps.map(step => step.id);
  assert.deepEqual(ids, [
    'welcome', 'home', 'widgets', 'proposals', 'map', 'searchViews', 'hideEvent', 'like',
    'agendaMoments', 'agendaCalendar', 'agendaFollowing', 'favorites',
    'menu', 'headerChat', 'headerNotifications', 'headerProfile', 'closing',
  ]);
  assert.match(steps.find(step => step.id === 'proposals')!.body, /appui long.*masquer/);
  for (const step of steps) {
    assert.equal('href' in step, false);
    assert.equal('target' in step, false);
  }
});

test('reduced motion keeps the drawer, profile and hidden event visible before the next action', () => {
  for (const id of ['menu', 'headerProfile'] as const) {
    assert.ok(tourStillFrame(id) >= 1510 && tourStillFrame(id) < 3000);
  }
  assert.ok(tourStillFrame('favorites') >= 840 && tourStillFrame('favorites') < 3100);
  assert.ok(tourStillFrame('hideEvent') >= 1290 && tourStillFrame('hideEvent') < 2360);
  assert.ok(tourStillFrame('searchViews') >= 2690);
});

test('express tour reuses five demonstrations and respects disabled features', () => {
  const full = buildLumiaTourSteps({ isProfessionnel: false, dashboard: true, lumiaChat: true });
  assert.deepEqual(expressTour(full).map(s => s.id), ['welcome', 'home', 'searchViews', 'like', 'agendaMoments', 'headerChat']);
  assert.match(expressTour(full)[3].body, /masquer/);
  assert.equal(full.length, 17);
  const pro = buildLumiaTourSteps({ isProfessionnel: true, dashboard: false, lumiaChat: false });
  assert.deepEqual(expressTour(pro).map(s => s.id), ['welcome', 'home', 'searchViews']);
});
