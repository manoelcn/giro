'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';

import { useAuth } from '../../shared/auth/AuthContext';
import { Feedback } from '../../shared/ui/Page';

const GiroIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={24}
    height={24}
    aria-hidden="true"
    {...props}
  >
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </svg>
);

const pageStyle: CSSProperties = {
  minHeight: '100%',
};

const contentStyle: CSSProperties = {
  width: '100%',
  maxWidth: 400,
};

export function LoginCardPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/reservations';

  if (status === 'authenticated') {
    return <Navigate replace to={from} />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const profile = await login(username, password);
      navigate(
        profile.role === 'CUSTOMER' && from === '/reservations' ? '/my/history' : from,
        { replace: true },
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Não foi possível entrar.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        {/* Logo */}
        <VStack gap={2} hAlign="center">
          <Icon icon={GiroIcon} size="lg" />
          <Text type="body" weight="bold" size="lg">
            Giro
          </Text>
        </VStack>

        {/* Card */}
        <Card padding={8} width="100%">
          <VStack gap={4} hAlign="stretch">
            {/* Header */}
            <VStack gap={1} hAlign="center">
              <Heading level={2} accessibilityLevel={1}>
                Entrar
              </Heading>
              <Text type="body" color="secondary" size="sm">
                Acesse com sua conta de funcionário ou cliente.
              </Text>
            </VStack>

            {error && (
              <Feedback role="alert" tone="error">
                {error}
              </Feedback>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit}>
              <VStack gap={3} hAlign="stretch">
                <TextInput
                  label="Usuário"
                  autoComplete="username"
                  placeholder="Seu usuário"
                  value={username}
                  onChange={setUsername}
                  size="lg"
                />
                <TextInput
                  label="Senha"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Sua senha"
                  value={password}
                  onChange={(v) => {
                    setPassword(v);
                    if (error) setError('');
                  }}
                  size="lg"
                />
                <Button
                  label="Entrar"
                  variant="primary"
                  size="lg"
                  type="submit"
                  isLoading={isSubmitting}
                  isDisabled={isSubmitting}
                />
              </VStack>
            </form>

            {/* Sign up link */}
            <VStack hAlign="center">
              <Text type="supporting" color="secondary">
                Não tem uma conta?{' '}
                <Link href="/register" type="supporting">
                  Criar conta de cliente
                </Link>
              </Text>
            </VStack>
          </VStack>
        </Card>

        {/* Footer info */}
        <VStack hAlign="center" width="100%">
          <Text type="supporting" color="secondary" justify="center">
            Sistema de Locadora de Veículos Giro
          </Text>
        </VStack>
      </VStack>
    </Center>
  );
}

export default LoginCardPage;
