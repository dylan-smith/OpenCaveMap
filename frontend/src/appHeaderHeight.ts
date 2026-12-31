// The signed-in app header's sizes: the logo's height on a phone-width screen (xs), which shows the small logo, and
// from sm up, which shows the wide one, and the band's padding above and below it. AppHeader draws with these, and
// they add up to its height on each.
export const logoHeight = { xs: 40, sm: 52 }
export const headerPaddingY = 8
export const appHeaderHeight = {
  xs: logoHeight.xs + 2 * headerPaddingY,
  sm: logoHeight.sm + 2 * headerPaddingY,
}
