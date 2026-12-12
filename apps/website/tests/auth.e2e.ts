import { test } from '@e2e-dev/web'
import { credentials, expect } from 'e2e'

test('signs in with account and password', async ({ app, agent, screen, browser }) => {
  await app.open('/#/login')

  const qa = credentials.user('qa')
  await agent.act('使用账号 {account} 和密码 {password} 登录', {
    params: { account: qa.username, password: qa.password },
  })

  await expect(browser).toHaveURL('/#/home')
  await expect(screen.getByText('企业详情')).toBeVisible()
})
