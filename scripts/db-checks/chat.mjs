// Lobby chat: profanity is masked on the server before it is stored.
export default async function run({ db, chk }) {
  const mask = async (text) => (await db.query(`select private.mask_profanity('${text.replaceAll("'", "''")}') m`)).rows[0].m
  const cases = [
    ['hepinizi sikeceğim', 'hepinizi *********'],
    ['SİKTİR git', '****** git'],
    ['s1ktir', '******'],
    ['amk ya', '*** ya'],
    ['orospu çocuğu', '****** çocuğu'],
    ['göt herif', '*** herif'],
    ['piç', '***'],
    ['FUCK you', '**** you'],
    ['what the fuck!', 'what the ****!'],
    ['sh1t happens', '**** happens'],
    ['bu ne sikim iş amk', 'bu ne ***** iş ***'],
  ]
  for (const [input, want] of cases) {
    const got = await mask(input)
    chk(`masks "${input}"`, got === want, got)
  }
  const clean = [
    'kitabı götürmek lazım',
    'altın sikke',
    'sık sık soru çözüyorum',
    'sıkıntı yok, sikinti da yok',
    'I got it',
    'sikayet etmem',
    'mal varlığı hukuku',
    'picnic and pictures',
    'cocktail Dickens',
    'Hukuk sınavı çok zor değil',
  ]
  for (const text of clean) {
    const got = await mask(text)
    chk(`leaves "${text}" alone`, got === text, got)
  }
}
