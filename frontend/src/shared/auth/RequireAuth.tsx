import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Text } from '@astryxdesign/core/Text'

import type { Role } from './api'
import { useAuth } from './AuthContext'
import { Feedback, Page } from '../ui/Page'

interface RequireAuthProps {
  children: ReactNode
  roles?: Role[]
}

export function RequireAuth({ children, roles }: RequireAuthProps) {
  const { status, hasRole } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <Text as="p">Carregando sessão…</Text>
  }
  if (status === 'anonymous') {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />
  }
  if (roles && !hasRole(...roles)) {
    return (
      <Page description="Seu perfil não tem acesso a esta tela." title="Acesso negado">
        <Feedback role="alert" tone="error">
          Fale com o gerente da filial se precisar desse acesso.
        </Feedback>
      </Page>
    )
  }
  return <>{children}</>
}
