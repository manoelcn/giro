from django.conf import settings
from django.core.checks import Error, Warning, register


@register()
def auth_bypass_check(app_configs, **kwargs):
    if not getattr(settings, 'GIRO_AUTH_BYPASS', False):
        return []
    if not settings.DEBUG:
        return [
            Error(
                'GIRO_AUTH_BYPASS está ativo com DEBUG=False: qualquer usuário autenticado '
                'tem acesso de gerente.',
                hint='Defina GIRO_AUTH_BYPASS=0 ou ative DEBUG apenas em desenvolvimento.',
                id='accounts.E002',
            )
        ]
    return [
        Warning(
            'GIRO_AUTH_BYPASS ativo: permissões por perfil e filial estão desligadas.',
            hint='Defina GIRO_AUTH_BYPASS=0 para aplicar as permissões reais.',
            id='accounts.W001',
        )
    ]
