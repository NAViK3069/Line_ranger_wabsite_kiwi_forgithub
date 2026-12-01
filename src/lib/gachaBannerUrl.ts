export function gachaBannerUrl(input: string): string | null {
  const value = input.trim()
  if (/^https?:\/\/\S+$/i.test(value)) return value
  if (!/^gacha_[a-z0-9_-]+(?:\.png)?$/i.test(value)) return null
  const filename = /\.png$/i.test(value) ? value : value + '.png'
  return 'https://game.line-scdn.net/inhouse/lgrangers/resources/gachagroup/bg/' + filename
}
