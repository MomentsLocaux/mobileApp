import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLumiaTourSteps, tourPanelBounds, LUMIA_TOUR_TARGET_RADIUS } from '../constants/lumiaTour';

test('the tour only visits enabled tabs, header actions and dashboard controls', () => {
  for (const isProfessionnel of [false, true]) {
    for (const dashboard of [false, true]) {
      for (const lumiaChat of [false, true]) {
        const steps = buildLumiaTourSteps({ isProfessionnel, dashboard, lumiaChat });
        const ids = steps.map((item) => item.id);
        assert.equal(new Set(ids).size, steps.length);
        assert.equal(ids.includes('widgets'), dashboard);
        assert.equal(ids.includes('headerChat'), lumiaChat && !isProfessionnel);
        assert.equal(ids.includes('favorites'), !isProfessionnel);
        assert.equal(ids.includes('proposals'), !isProfessionnel);
        assert.equal(steps.find((step) => step.id === 'searchViews')?.href, '/(tabs)/map');
        assert.equal(ids[ids.indexOf('map') + 1], 'searchViews');
        assert.equal(steps.at(-1)?.href, '/(tabs)');
        assert.equal(steps.at(-1)?.id, 'closing');
        for (const step of steps.slice(0, -1))
          assert.ok(step.target && LUMIA_TOUR_TARGET_RADIUS[step.target]);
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
