import vuetify from 'eslint-config-vuetify'

export default [
  { ignores: ['dist/**', 'release/**'] },
  ...(await vuetify({ ts: false })),
]
