from accounts.domain.employee import Employee
from accounts.domain.exceptions import AccessDeniedException


def ensure_actor_can_operate(actor: Employee | None, branch_id: int | None) -> None:
    """`actor=None` significa chamada interna ou GIRO_AUTH_BYPASS ativo."""
    if actor is None or branch_id is None:
        return
    if not actor.can_operate_in_branch(branch_id):
        raise AccessDeniedException('Você não pode operar em outra filial.')


def scoped_branch(actor: Employee | None, requested_branch_id: int | None) -> int | None:
    """Filial efetiva de uma consulta: atendente sempre vê apenas a própria filial."""
    if actor is None:
        return requested_branch_id
    scope = actor.branch_scope()
    if scope is None:
        return requested_branch_id
    if requested_branch_id is not None and requested_branch_id != scope:
        raise AccessDeniedException('Você não pode consultar outra filial.')
    return scope
