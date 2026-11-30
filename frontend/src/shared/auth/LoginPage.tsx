import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@astryxdesign/core/Button'
import { Field } from '@astryxdesign/core/Field'
import { Link } from '@astryxdesign/core/Link'
import { VStack } from '@astryxdesign/core/VStack'

import { useAuth } from './AuthContext'
import { Feedback, Page } from '../ui/Page'

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/reservations'

  if (status === 'authenticated') {
    return <Navigate replace to={from} />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const profile = await login(username, password)
      navigate(
        profile.role === 'CUSTOMER' && from === '/reservations' ? '/my/history' : from,
        { replace: true },
      )
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Não foi possível entrar.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page description="Acesse com sua conta de funcionário ou cliente." eyebrow="Giro" title="Entrar">
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Field inputID="login-username" label="Usuário">
            <input
              autoComplete="username"
              className="native-control"
              id="login-username"
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </Field>
          <Field inputID="login-password" label="Senha">
            <input
              autoComplete="current-password"
              className="native-control"
              id="login-password"
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <Button isDisabled={isSubmitting} label="Entrar" type="submit" />
          <Link href="/register">Criar conta de cliente</Link>
        </VStack>
      </form>
    </Page>
  )
}
