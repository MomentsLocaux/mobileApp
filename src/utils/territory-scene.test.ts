import test from 'node:test';
import assert from 'node:assert/strict';
import { activityLevel } from './territory-activity';
import { sceneWeather, todayWeather } from './territory-scene';

const start = Date.UTC(2026, 11, 16) / 1000;
const at = (hours: number) => new Date((start + hours * 3600) * 1000);
const forecast = {
  hourly: {
    time: Array.from({ length: 48 }, (_, h) => start + h * 3600),
    weather_code: [0, 3, 45, 51, 61, 71, 95, null],
  },
  daily: { sunrise: [start + 7 * 3600, start + 31 * 3600], sunset: [start + 16 * 3600, start + 40 * 3600] },
};

test('scene and legend share their four boundaries', () => {
  assert.deepEqual([0, 34, 35, 59, 60, 79, 80, 100].map(activityLevel), [0, 0, 1, 1, 2, 2, 3, 3]);
});
test('local sunrise and sunset use absolute instants across both forecast days', () => {
  assert.deepEqual([6, 6.5, 8.5, 15, 16.5, 31, 39].map(h => sceneWeather(at(h), forecast).light),
    ['night', 'dawn', 'day', 'dusk', 'night', 'dawn', 'dusk']);
});
test('rain, snow and other conditions follow the current forecast hour', () => {
  assert.deepEqual(forecast.hourly.weather_code.map((_, h) => sceneWeather(at(h + 0.5), forecast).weather),
    ['clear', 'cloudy', 'fog', 'drizzle', 'rain', 'snow', 'thunder', 'unknown']);
});
test('missing or expired forecast uses device time without inventing weather', () => {
  const local = new Date(2027, 0, 10, 12);
  assert.deepEqual(sceneWeather(local, forecast), { light: 'day', weather: 'unknown' });
  assert.deepEqual(sceneWeather(new Date(2027, 0, 10, 22)), { light: 'night', weather: 'unknown' });
});

test('header temperature uses the same hour as the scene and keeps zero distinct from missing', () => {
  const data = { ...forecast, hourly: { ...forecast.hourly, temperature_2m: [0, -3.8, null] } };
  assert.equal(sceneWeather(at(0), data).temperature, 0);
  assert.equal(sceneWeather(at(1.5), data).temperature, -4);
  assert.equal(sceneWeather(at(2), data).temperature, undefined);
});

test('day forecast uses territory time, preserves zero and ends at local midnight', () => {
  const data = {
    ...forecast, timezone: 'Europe/Paris',
    hourly: {
      ...forecast.hourly, temperature_2m: [-4, 12, 0],
      wind_speed_10m: [null, 8, 0], precipitation_probability: [null, 30, 0],
    },
  };
  const day = todayWeather(at(2.5), data);
  assert.equal(day?.sunrise, '08 h 00');
  assert.equal(day?.sunset, '17 h 00');
  assert.equal(day?.min, -4);
  assert.equal(day?.max, 12);
  assert.equal(day?.hours[0].label, '03 h');
  assert.equal(day?.hours[0].wind, 0);
  assert.equal(day?.hours[0].precipitation, 0);
  assert.equal(day?.hours[0].temperature, 0);
  assert.equal(day?.hours.length, 21);
  assert.equal(todayWeather(at(22.5), data)?.hours.length, 1);
  assert.equal(todayWeather(at(23.5), data)?.hours[0].label, '00 h');
  assert.equal(todayWeather(at(23.5), data)?.min, null);
  assert.equal(todayWeather(at(23.5), data)?.hours[0].precipitation, null);
});

test('missing forecast never fabricates weather details', () => {
  assert.equal(todayWeather(at(4)), null);
  assert.equal(todayWeather(at(4), { ...forecast, timezone: 'Invalid/Place' }), null);
});
