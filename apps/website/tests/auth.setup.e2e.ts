import { test } from '@e2e-dev/web'
import { credentials, expect } from 'e2e'

test.setup('sign in as qa', {
  sessions: ['qa'],
}, async ({ app, screen, session, browser }) => {
  const qa = credentials.user('qa')
  await app.open('/#/login')
  await screen.getByPlaceholder('用户名/手机号').fill(qa.username)
  await screen.getByPlaceholder('密码').fill(qa.password)
  await screen.getByRole('checkbox', '我已阅读并同意').check()
  await screen.getByRole('button', '登录').tap()

  await expect(browser).toHaveURL('/#/home')
  await session.save('qa')
})
