import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import React from 'react'

import config from '@/payload.config'
import './styles.css'

export default async function HomePage() {
  const headers = await getHeaders()
  const payloadConfig = await config
  const payload = await getPayload({ config: payloadConfig })
  const { user } = await payload.auth({ headers })

  return (
    <div className="home">
      <div className="content">
        <h1>GoGoCash Learn CMS</h1>
        <p>
          Headless Payload CMS for <code>gogocash.co/learn</code>. Edit content in
          the admin panel; the marketing site fetches published articles at build
          time.
        </p>
        {!user || !('email' in user) ? null : <p>Signed in as {user.email}</p>}
        <div className="links">
          <a className="admin" href={payloadConfig.routes.admin}>
            Open admin
          </a>
          <a className="docs" href="/api/learn-articles" rel="noopener noreferrer">
            Public learn-articles API
          </a>
        </div>
      </div>
    </div>
  )
}
