import {
  COMPILED_DEFAULT_HOME_LAYOUT,
  HOME_LAYOUT_MODULE_IDS,
  HOME_LAYOUT_MUST_NAME_EVERY_MODULE_MESSAGE,
  HOME_LAYOUT_UNKNOWN_MODULE_MESSAGE,
  isCompleteHomeLayout,
  liveHomeLayoutModuleIds,
  resolveHomeLayout,
} from '@gogocash/contracts';

describe('resolveHomeLayout', () => {
  it("uses today's Thailand home order when nothing is recorded", () => {
    expect(resolveHomeLayout([])).toEqual([...COMPILED_DEFAULT_HOME_LAYOUT]);
    expect(resolveHomeLayout(undefined)).toEqual([
      ...COMPILED_DEFAULT_HOME_LAYOUT,
    ]);
    expect(resolveHomeLayout([]).map((row) => row.id)).toEqual([
      'hero_banners',
      'top_brands',
      'categories',
      'landing_rails',
      'quest_promo',
    ]);
  });

  it('does not fold an empty VN overlay onto a recorded TH layout', () => {
    const thHiddenHero = resolveHomeLayout([
      { id: 'hero_banners', state: 'hidden' },
      { id: 'top_brands', state: 'live' },
      { id: 'categories', state: 'live' },
      { id: 'landing_rails', state: 'live' },
      { id: 'quest_promo', state: 'live' },
    ]);
    expect(thHiddenHero[0]).toEqual({ id: 'hero_banners', state: 'hidden' });
    expect(resolveHomeLayout([])).toEqual([...COMPILED_DEFAULT_HOME_LAYOUT]);
  });

  it('keeps admin order and appends missing catalog members from the compiled default', () => {
    expect(
      resolveHomeLayout([
        { id: 'categories', state: 'live' },
        { id: 'hero_banners', state: 'hidden' },
      ]),
    ).toEqual([
      { id: 'categories', state: 'live' },
      { id: 'hero_banners', state: 'hidden' },
      { id: 'top_brands', state: 'live' },
      { id: 'landing_rails', state: 'live' },
      { id: 'quest_promo', state: 'live' },
    ]);
  });

  it('drops an invented module id rather than drawing it', () => {
    expect(
      resolveHomeLayout([
        { id: 'made_up_rail', state: 'live' },
        { id: 'hero_banners', state: 'hidden' },
      ]),
    ).toEqual([
      { id: 'hero_banners', state: 'hidden' },
      { id: 'top_brands', state: 'live' },
      { id: 'categories', state: 'live' },
      { id: 'landing_rails', state: 'live' },
      { id: 'quest_promo', state: 'live' },
    ]);
  });

  it('keeps the first copy of a duplicated id', () => {
    expect(
      resolveHomeLayout([
        { id: 'hero_banners', state: 'hidden' },
        { id: 'hero_banners', state: 'live' },
        { id: 'top_brands', state: 'live' },
        { id: 'categories', state: 'live' },
        { id: 'landing_rails', state: 'live' },
        { id: 'quest_promo', state: 'live' },
      ])[0],
    ).toEqual({ id: 'hero_banners', state: 'hidden' });
  });
});

describe('isCompleteHomeLayout', () => {
  it('accepts a permutation of the closed catalog', () => {
    expect(
      isCompleteHomeLayout([
        { id: 'quest_promo', state: 'hidden' },
        { id: 'landing_rails', state: 'live' },
        { id: 'categories', state: 'live' },
        { id: 'top_brands', state: 'hidden' },
        { id: 'hero_banners', state: 'live' },
      ]),
    ).toBe(true);
  });

  it('rejects a missing or invented member', () => {
    expect(isCompleteHomeLayout(COMPILED_DEFAULT_HOME_LAYOUT.slice(0, 4))).toBe(
      false,
    );
    expect(
      isCompleteHomeLayout([
        ...COMPILED_DEFAULT_HOME_LAYOUT.slice(0, 4),
        { id: 'made_up_rail', state: 'live' },
      ]),
    ).toBe(false);
    expect(HOME_LAYOUT_MUST_NAME_EVERY_MODULE_MESSAGE).toContain(
      'every catalog module',
    );
    expect(HOME_LAYOUT_UNKNOWN_MODULE_MESSAGE).toContain('invent');
  });
});

describe('liveHomeLayoutModuleIds', () => {
  it('omits hidden catalog members', () => {
    expect(
      liveHomeLayoutModuleIds([
        { id: 'hero_banners', state: 'hidden' },
        { id: 'top_brands', state: 'live' },
        { id: 'categories', state: 'live' },
        { id: 'landing_rails', state: 'hidden' },
        { id: 'quest_promo', state: 'live' },
      ]),
    ).toEqual(['top_brands', 'categories', 'quest_promo']);
  });

  it('names every compiled-default module as live', () => {
    expect(liveHomeLayoutModuleIds([...COMPILED_DEFAULT_HOME_LAYOUT])).toEqual([
      ...HOME_LAYOUT_MODULE_IDS,
    ]);
  });
});
