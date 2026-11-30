# Giro

Disciplina: **Linguagem de Programação II**  
Tema: sistema de locadora de veículos.

O Giro é uma aplicação web de locação de veículos. O back-end usa Django e Django REST Framework; o front-end usa React e Vite; os dados persistem em SQLite; a API usa autenticação JWT.

## Integrantes

| Nome | Matrícula |
| --- | --- |
| [Kaua Vinicius Ramos Campos](https://github.com/kauacampostp) | 20250029793 |
| [Joao Vitor Guimaraes Albarello](https://github.com/jvguimaraess) | 20250028983 |
| [Manoel Candido Neto](https://github.com/manoelcn) | 20250032752 |
| [Maria Fernanda Magalhaes Freitas](https://github.com/nandamfmf) | 20250016150 |


Repositório: https://github.com/manoelcn/giro

## 2. Como executar a aplicação

### Pré-requisitos

- Python **3.14** (ambiente validado: Python 3.14.10), com `venv` e `pip`.
- Node.js **24.x** e npm (ambiente validado: Node 24.16.0 e npm 11.13.0).
- Git.

Os requisitos Python são definidos em `backend/requirements.txt`:

```text
Django>=5.2.8,<5.3
djangorestframework>=3.16,<3.17
djangorestframework-simplejwt==5.5.1
```

O front-end usa React 19.3, Vite 8.3 e Vitest 5.1, entre outras bibliotecas, conforme `frontend/package.json`.

### Back-end

A partir da raiz do repositório:

```bash
cd backend
cp -n .env.example .env
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_all
.venv/bin/python manage.py runserver
```

O significado de cada comando é:

| Comando | Para que serve |
| --- | --- |
| `cd backend` | Entra na pasta que contém `manage.py`, o projeto Django e o banco SQLite. Os próximos comandos devem ser executados nessa pasta. |
| `cp -n .env.example .env` | Cria a configuração local a partir do modelo, sem sobrescrever um `.env` que já exista. |
| `python -m venv .venv` | Cria um ambiente virtual isolado em `backend/.venv`, evitando misturar as bibliotecas do projeto com as do sistema. |
| `.venv/bin/python -m pip install -r requirements.txt` | Instala as dependências Django, DRF, JWT e leitura de `.env` declaradas no projeto. |
| `.venv/bin/python manage.py migrate` | Cria ou atualiza as tabelas do banco SQLite aplicando todas as migrations. Deve ser executado antes do primeiro uso e após alterações nas migrations. |
| `.venv/bin/python manage.py seed_all` | Preenche o banco com dados completos de demonstração e é o comando recomendado para preparar a apresentação. Ele chama `seed_base` e cria usuários, locações e dados financeiros. |
| `.venv/bin/python manage.py runserver` | Inicia o servidor de desenvolvimento Django. Enquanto estiver aberto, a API fica disponível em `http://127.0.0.1:8000/`. |

#### Configurações locais (`.env`)

O back-end carrega variáveis do arquivo `backend/.env` ao iniciar. O repositório inclui `backend/.env.example` como modelo; o arquivo `backend/.env` é local e ignorado pelo Git.

Na primeira configuração, execute `cp -n .env.example .env` dentro de `backend/`. Isso cria `backend/.env` sem substituir uma configuração local que já exista. Edite esse arquivo antes de iniciar o Django; as alterações são lidas quando o processo do servidor começa, então reinicie o servidor depois de mudar valores.

O modelo contém as configurações de ambiente usadas pelo Django:

| Variável | Finalidade | Valor local do exemplo |
| --- | --- | --- |
| `SECRET_KEY` | Chave secreta do Django; use uma chave longa e privada fora do ambiente local. | Chave somente para demonstração local |
| `DEBUG` | Liga mensagens e ferramentas de depuração. | `True` |
| `ALLOWED_HOSTS` | Hosts permitidos, separados por vírgula. | `localhost,127.0.0.1` |
| `GIRO_AUTH_BYPASS` | Desativa permissões por perfil/filial quando `True`. | `0` (permissões ativadas) |
| `SQLITE_DATABASE` | Caminho do banco SQLite principal. Caminhos relativos são resolvidos a partir de `backend/`. | `db.sqlite3` |
| `SQLITE_TEST_DATABASE` | Caminho do banco temporário de testes. | `test_db.sqlite3` |
| `SQLITE_TIMEOUT` | Tempo máximo de espera do SQLite por uma conexão de escrita, em segundos. | `20` |
| `RENTALS_INTER_BRANCH_FEE` | Taxa cobrada quando o veículo é devolvido em outra filial. | `79.99` |
| `JWT_ACCESS_TOKEN_HOURS` | Validade do token de acesso. | `8` horas |
| `JWT_REFRESH_TOKEN_DAYS` | Validade do token de renovação. | `1` dia |

O arquivo `.env` local não é versionado; mantenha `SECRET_KEY` privada. A chave do `.env.example` serve apenas para desenvolvimento local: substitua-a por uma chave aleatória e privada antes de qualquer implantação. Variáveis exportadas no terminal prevalecem sobre as do arquivo `.env`. Se `DEBUG=False`, configure `ALLOWED_HOSTS` com os domínios reais e nunca habilite `GIRO_AUTH_BYPASS`.

#### Comandos de dados e atrasos

Os seguintes comandos são opcionais durante o uso normal:

```bash
.venv/bin/python manage.py seed_base
.venv/bin/python manage.py verify_overdue
.venv/bin/python manage.py verify_overdue --now 2030-01-04T11:00:01Z
```

| Comando | Para que serve |
| --- | --- |
| `seed_base` | Executado pelo `seed_all`, cria ou atualiza dados básicos: duas filiais, seis veículos, quatro clientes, CNHs, seguros básicos/completos e funcionários. Não cria os usuários de login nem os dados financeiros completos de demonstração. |
| `verify_overdue` | Verifica locações retiradas cuja devolução prevista ultrapassou uma hora de tolerância. Essas locações são alteradas de `PICKED_UP` para `OVERDUE`; o comando também identifica reservas futuras afetadas pelo mesmo veículo. |
| `verify_overdue --now 2030-01-04T11:00:01Z` | Faz a mesma verificação usando uma data e hora específicas no formato ISO 8601, em vez do horário atual. É útil para demonstrações e testes previsíveis. |

Em ambiente de desenvolvimento, a API fica normalmente em `http://127.0.0.1:8000/`.

### Front-end

Em outro terminal:

```bash
cd frontend
npm ci
npm run dev
```

| Comando | Para que serve |
| --- | --- |
| `cd frontend` | Entra na pasta que contém o projeto React/Vite e o `package.json`. |
| `npm ci` | Instala exatamente as dependências registradas em `package-lock.json`. É mais adequado que `npm install` para preparar o projeto em uma máquina limpa. |
| `npm run dev` | Inicia o servidor de desenvolvimento do front-end e informa o endereço acessível no navegador, normalmente `http://localhost:5173/`. |

O Vite informa o endereço do servidor; o cliente envia chamadas relativas a `/api`, por exemplo pela função `apiRequest()` em `frontend/src/shared/api/client.ts`.

### Credenciais de demonstração

O comando `seed_all`, em `backend/accounts/management/commands/seed_all.py`, cria ou atualiza estes usuários com a senha `giro2026`:

**Senha dos usuários de demonstração:** `giro2026`.

| Usuário | Perfil | Filial |
| --- | --- | --- |
| `marina` | Gerente (`MANAGER`) | Centro |
| `paulo` | Atendente (`ATTENDANT`) | Centro |
| `rita` | Atendente (`ATTENDANT`) | Jardins |
| `ana@example.test` | Cliente (`CUSTOMER`), perfil vinculado à Ana Silva | — |
| `admin` | `giro2026`; superusuário do Django, sem cadastro de funcionário ativo no Giro | — |

Todos os usuários de demonstração, inclusive o perfil da cliente Ana, usam a senha `giro2026`. Dados adicionais: Ana Silva não possui saldo pendente; Bruno Costa possui multa por avaria e atraso. Os dados são definidos por `seed_all` e pelo comando base `seed_base`.

Para exigir as permissões reais de perfil e filial, deixe `GIRO_AUTH_BYPASS=0` em `backend/.env` e inicie o servidor normalmente:

```bash
cd backend
.venv/bin/python manage.py runserver
```

O `GIRO_AUTH_BYPASS` controla as permissões de perfil e filial no back-end; não oculta necessariamente todas as páginas no front-end. Não use `GIRO_AUTH_BYPASS=1` em produção.

### Validação

```bash
cd backend
.venv/bin/python manage.py test --noinput
.venv/bin/python manage.py check
.venv/bin/python manage.py makemigrations --check --dry-run
```

| Comando | Para que serve |
| --- | --- |
| `python manage.py test --noinput` | Executa toda a suíte de testes Django sem perguntar antes de recriar o banco de teste. |
| `python manage.py check` | Executa os controles internos do Django e também os checks do projeto, como avisos sobre `GIRO_AUTH_BYPASS`. |
| `python manage.py makemigrations --check --dry-run` | Verifica se os models possuem migrations pendentes sem criar arquivos. Caso encontre alterações não migradas, a saída informa o que precisa ser corrigido. |

No momento da elaboração deste README, a suíte Django passou com 221 testes. A suíte front-end passou com 61 testes em 15 arquivos.

```bash
cd frontend
npm run test -- --run --maxWorkers=2
npm run lint
npm run build
```

| Comando | Para que serve |
| --- | --- |
| `npm run test -- --run --maxWorkers=2` | Executa os testes Vitest uma única vez e limita o número de processos para evitar consumo excessivo de recursos. |
| `npm run lint` | Executa o Oxlint sobre o código TypeScript/React para procurar problemas de qualidade e possíveis erros. |
| `npm run build` | Executa a compilação TypeScript e gera a versão otimizada do front-end em `frontend/dist/`. |

## 3. Visão geral do sistema

O sistema organiza o ciclo de reserva, retirada, devolução e finalização de uma locação em várias filiais. Também cobre frota, clientes, seguros, funcionários, pagamentos, multas, cauções e relatórios.

### Stack e arquitetura

| Parte | Tecnologias |
| --- | --- |
| Back-end | Django 5.2, Django REST Framework 3.16, Simple JWT |
| Front-end | React 19, React Router 7, Vite 8, Astryx Design |
| Banco | SQLite |
| Testes | Django TestCase/APITestCase e Vitest/Testing Library |

O back-end está dividido em módulos:

| Módulo | Responsabilidade |
| --- | --- |
| `backend/core/` | exceção base, handler global da API e cálculo monetário com `Decimal` |
| `backend/rentals/` | reservas, locações, estados, prazos, vistorias, retirada, devolução e consultas |
| `backend/fleet/` | filiais, veículos, subclasses da frota, disponibilidade, manutenção e vistoria |
| `backend/customers/` | clientes, CNH, elegibilidade, seguros, orçamento e descontos |
| `backend/accounts/` | funcionários, perfis, login JWT e autorização por filial |
| `backend/finance/` | caução, cobranças, multas, pagamentos, inadimplência e relatório |

### Regras de organização

Regras de domínio ficam em `domain/`, `services/` ou métodos de modelos de domínio. Views, serializers e componentes React não devem decidir regras de negócio por si; eles validam entrada, chamam um serviço e exibem o resultado.

Os módulos se comunicam por:

- contratos em `rentals/services/ports.py`;
- métodos dos services dos demais módulos;
- identificadores inteiros como `customer_id`, `vehicle_id`, `branch_id` e `rental_id`;
- associações entre módulos sem `ForeignKey` do Django;
- transações locais a cada operação quando necessário.

A fábrica padrão em `backend/rentals/services/factories.py` conecta os serviços reais de frota, clientes, seguros e financeiro. `RentalQuoteAdapter` adapta a cotação de customers ao contrato de rentals; os fakes ficam restritos a testes.

## 4. Diagrama de Classes (UML)

O diagrama já produzido pelo grupo está em [`docs/uml.md`](docs/uml.md). Ele contém a visão geral entre módulos e os diagramas das áreas `rentals`, `fleet`, `customers`, `accounts`, `finance` e das exceções. Consulte o arquivo para todas as classes, relações e multiplicidades.

Principais relações reais:

- `Reservation` é opcionalmente associada a uma `Rental` por `reservation_id`; no ORM, `Rental.reservation` usa `OneToOneField`.
- `Reservation` referencia `Customer`, `Vehicle`, `Branch` e, opcionalmente, `Insurance` por identificadores.
- `Vehicle` pertence a uma `Branch`; `Maintenance` pertence a um `Vehicle`.
- `Customer` agrega vários `DriverLicense`.
- `Insurance` possui filhas `BasicInsurance` e `FullInsurance`.
- `Employee` agrega um `EmployeeRole`; `ManagerRole` e `AttendantRole` implementam comportamentos próprios.
- `Debt` possui `Charge` e `Fine` como subclasses.
- `Debt`, `Deposit`, `Payment` e `Fine` usam identificadores de locação/cliente/filial em vez de `ForeignKey` entre apps.

No diagrama e no código não existem ForeignKey entre apps diferentes; identificadores preservam o desacoplamento.

## 5. Modelagem orientada a objetos

### Classes de domínio

| Classe | Módulo | Responsabilidade | Principais atributos |
| --- | --- | --- | --- |
| `Rental` | `rentals/domain/rental.py` | Estado da locação | `reservation_id`, `status` |
| `Reservation` | `rentals/domain/reservation.py` | Estado e período da reserva | `customer_id`, `vehicle_id`, `starts_at`, `expected_return_at`, `status` |
| `Branch` | `fleet/models.py` | Unidade física | `name`, `address`, `city`, `state` |
| `Vehicle` | `fleet/models.py` | Veículo disponível ou alugado | `plate`, `model`, `status`, `branch`, `daily_rate`, `deposit_amount` |
| `Car` | `fleet/models.py` | Veículo com atributos próprios | `doors`, `trunk_capacity_liters` |
| `Motorcycle` | `fleet/models.py` | Motocicleta | `displacement_cc`, `helmet_included` |
| `UtilityVehicle` | `fleet/models.py` | Veículo utilitário | `load_capacity_kg` |
| `Inspection` | `fleet/models.py` | Vistoria de saída ou entrada | `rental_id`, `inspection_type`, `mileage`, `damages` |
| `Maintenance` | `fleet/models.py` | Manutenção aberta ou encerrada | `vehicle`, `reason`, `mileage`, `started_at`, `completed_at` |
| `Customer` | `customers/models.py` | Cliente locador | `full_name`, `national_id`, `birth_date`, `status`, `completed_rentals` |
| `DriverLicense` | `customers/models.py` | CNH e categoria | `number`, `category`, `expires_on` |
| `Insurance` | `customers/models.py` | Seguro base | `daily_cost`, `deductible`, `coverage_limit` |
| `BasicInsurance` | `customers/models.py` | Seguro básico | `customer_share_percent` |
| `FullInsurance` | `customers/models.py` | Seguro completo | `third_party_coverage`, `roadside_assistance` |
| `EmployeeRole` | `accounts/domain/roles.py` | Contrato abstrato de perfil | `code`, `label` |
| `ManagerRole` | `accounts/domain/roles.py` | Gerência sem restrição de filial | acesso global e gestão de funcionários |
| `AttendantRole` | `accounts/domain/roles.py` | Operação restrita à filial | `own_branch_id == target_branch_id` |
| `Employee` | `accounts/domain/employee.py` | Funcionário e perfil | `_employee_id`, `_role`, `_branch_id`, `_is_active` |
| `Debt` | `finance/domain/debt.py` | Dívida abstrata | `_amount`, `_amount_paid`, `_customer_id`, `_rental_id` |
| `Charge` | `finance/domain/debt.py` | Cobrança do locação | `_charge_type` |
| `Fine` | `finance/domain/debt.py` | Multa | `_fine_type` |
| `Deposit` | `finance/domain/deposit.py` | Caução | `_amount_held`, `_amount_applied`, `_amount_released` |

Portanto, o projeto possui mais de 10 classes próprias de domínio; a hierarquia mais ampla está realmente representada em `domain/` ou em classes Django de domínio.

### Encapsulamento

O domínio puro usa atributos privados expostos por propriedades de leitura:

```python
@property
def outstanding(self) -> Decimal:
    return self._amount - self._amount_paid

def pay(self, value, *, at):
    ...
```

Esse padrão está em `finance/domain/debt.py`: `Debt.pay()` controla a alteração de `amount_paid`, não permite pagamento além do saldo e lança `DebtAlreadyPaidException` ou `InvalidAmountException`.

`Employee`, em `accounts/domain/employee.py`, mantém `_role`, `_branch_id` e `_is_active` privados. Operações como `rename()`, `change_role()`, `transfer_to()`, `activate()` e `deactivate()` são responsáveis pelas mudanças. `deactivate()` não permite que o próprio usuário se desative.

`Deposit`, em `finance/domain/deposit.py`, expõe `available` e só altera os valores por `hold()`, `apply()` e `release()`. `Rental.transition_to()` e `Reservation.transition_to()` centralizam a mudança de estado e impedem transições não autorizadas.

### Herança e polimorfismo

#### Veículos

`Vehicle` é a classe base Django em `fleet/models.py`; `Car`, `Motorcycle` e `UtilityVehicle` são filhas próprias com atributos específicos:

- `Car`: `doors`, `trunk_capacity_liters`.
- `Motorcycle`: `displacement_cc`, `helmet_included`.
- `UtilityVehicle`: `load_capacity_kg`.

`Vehicle.vehicle_type` identifica a filha concreta e `Vehicle.get_rental_terms()` cria `RentalTerms`. Os métodos de comportamento do veículo incluem `mark_reserved()`, `mark_rented()`, `release()` e `send_to_maintenance()`. Não foram confirmadas implementações próprias de `calculate_daily_rate()`, `required_license_category()` ou `minimum_driver_age()` nas subclasses; esses dados vêm dos campos herdados da base e das filhas, pelo método `get_rental_terms()`. Assim, a hierarquia de veículos existe e possui membros próprios, mas o polimorfismo principal deve ser considerado o despacho de `vehicle_type` e a lógica específica dos atributos.

#### Seguros

`Insurance` é a base em `customers/models.py`. `BasicInsurance` implementa `calculate_customer_damage_cost(damage_value)` com `customer_share_percent`; `FullInsurance` limita o valor cobrado ao `deductible`. Ambas sobrescrevem o contrato relevante e `Insurance.get_real()` devolve a instância concreta de acordo com a relação Django. `calculate_daily_cost()` é herdado e calcula o custo diário.

A base lança `NotImplementedError` em `calculate_customer_damage_cost()` caso seja usada diretamente. A implementação concreta resolve a diferença entre seguro básico e completo.

#### Perfis de funcionário

`EmployeeRole` é abstrata em `accounts/domain/roles.py`. `ManagerRole` permite operação em qualquer filial e gerencia funcionários; `AttendantRole` permite operação somente na própria filial e não pode gerenciar funcionários nem ver faturamento.

`Employee.can_operate_in_branch()` e `Employee.branch_scope()` delegam o comportamento ao objeto polimórfico `_role`. Isso é um polimorfismo próprio e diretamente ligado à autorização.

#### Dívidas

`Debt` é abstrata em `finance/domain/debt.py`. `Charge` e `Fine` implementam `kind()`, `description()` e `is_penalty()`. Serviços de pagamento tratam os dois como `Debt`, usando `outstanding`, `status`, `is_pending` e `pay()`. Esse polimorfismo resolve cálculos de saldo e alocação sem separar cobranças e multas em serviços duplicados.

### Classe com estado dinâmico: `Rental`

Estados reais em `rentals/domain/enums.py`:

```text
RESERVED -> PICKED_UP -> OVERDUE -> RETURNED -> COMPLETED
                  |          |
                  +-> RETURNED
                  CANCELED
```

```mermaid
stateDiagram-v2
    [*] --> RESERVED
    RESERVED --> PICKED_UP
    RESERVED --> CANCELED
    PICKED_UP --> RETURNED
    PICKED_UP --> OVERDUE
    OVERDUE --> RETURNED
    RETURNED --> COMPLETED
    COMPLETED --> [*]
    CANCELED --> [*]
```

| De | Para | Condição real |
| --- | --- | --- |
| `RESERVED` | `PICKED_UP` | Retirada com vistoria de saída, elegibilidade, caução mínima e transição válida |
| `RESERVED` | `CANCELED` | Cancelamento antes da retirada e dentro da regra de prazo |
| `PICKED_UP` | `RETURNED` | Vistoria de entrada registrada |
| `PICKED_UP` | `OVERDUE` | Previsão ultrapassada em pelo menos uma hora |
| `OVERDUE` | `RETURNED` | Vistoria de entrada registrada |
| `RETURNED` | `COMPLETED` | Saldo quitado após aplicar a caução |
| qualquer outra combinação | — | `InvalidStateTransitionException` |

`Reservation` possui estados próprios: `CONFIRMED -> CANCELED` ou `CONFIRMED -> FULFILLED`, implementados em `rentals/domain/reservation.py`.

### Interação entre classes

- **Orçamento:** `ReservationService`, `Vehicle`, `QuoteService`, `Insurance` e `Customer` fornecem dados e descontos.
- **Reserva:** `ReservationService` cria `Reservation` e `Rental`, verifica conflito e registra snapshots de preço.
- **Retirada:** `RentalService`, `Rental`, `Reservation`, `Customer`, `CustomerService`, `Inspection`, `PaymentService` e `Vehicle` confirmam elegibilidade, vistoria, caução e mudança de estado.
- **Devolução:** `RentalService`, `Inspection`, `Vehicle`, `Insurance`, `FineService` e `PaymentService` calculam atraso, avaria, devolução interfilial e status `RETURNED`.
- **Finalização:** `RentalService`, `FinanceQuery`, `Deposit` e `PaymentService` tentam quitar o saldo e podem deixar a locação como pendente.

## 6. Regras de negócio implementadas

| ID | Descrição | Local | Exceção |
| --- | --- | --- | --- |
| RN01 | A CNH deve valer até o último dia da locação. | `CustomerService.validate_eligibility()`, `customers/services/customers.py` | `ExpiredLicenseException` |
| RN02 | A categoria da CNH deve permitir dirigir o veículo. | `CustomerService.validate_eligibility()`, `DriverLicense.allows()` | `IncompatibleLicenseCategoryException` |
| RN03 | O cliente precisa ter a idade mínima na retirada. | `CustomerService.validate_eligibility()`, `Customer.age_on()` | `MinimumAgeException` |
| RN04 | Cliente com cobrança ou multa pendente não pode locar. | `DelinquencyPolicy.ensure_can_rent()`, `finance/domain/policies.py` | `DelinquentCustomerException` |
| RN05 | Não pode haver reserva conflitante do mesmo veículo no período. | `ReservationRepository.has_conflict()`, `ReservationService.create()` | `ConflictingReservationException` |
| RN06 | Cancelamento só é permitido antes da retirada e em reserva confirmada. | `ReservationService._validate_cancellable()` | `CancellationDeadlineExceededException`, `InvalidStateTransitionException` |
| RN07 | Cancelamento com menos de 24 horas gera cobrança de 20% da primeira diária. | `ReservationService._cancellation_amount()` | nenhuma quando não é cobrança |
| RN08 | Orçamento concede 10% para locações de 7+ dias e 5% de fidelidade para 5+ locações. | `QuoteService.simulate()`, `customers/services/customers.py` | `GiroException` de período inválido indireto |
| RN09 | Devolução em filial diferente gera taxa interfilial de R$ 79,99. | `RentalService.return_vehicle()`, `config/settings.py` | nenhuma específica |
| RN10 | Atraso superior à tolerância de uma hora é cobrado por dia a 110% da diária. | `RentalService._late_day_count()` e `return_vehicle()` | nenhuma específica |
| RN11 | Retirada exige vistoria de saída e caução mínima. | `RentalService.pick_up()` | `PendingInspectionException`, `InsufficientDepositException` |
| RN12 | O custo da avaria usa a caução disponível; o excedente vira multa. | `DamageDepositPolicy.split()`, `FineService.register_damage()` | `InvalidAmountException` |
| RN13 | Uma locação só avança para estados permitidos. | `Rental.transition_to()`, `Reservation.transition_to()` | `InvalidStateTransitionException` |
| RN14 | Atendente opera apenas na própria filial; gerente não tem restrição. | `ManagerRole`/`AttendantRole`, `accounts/domain/roles.py` | `AccessDeniedException` |

Outras validações implementadas:

- O veículo precisa estar disponível ou operacional antes da reserva/retirada.
- A devolução exige vistoria de entrada.
- Finalização não ocorre com saldo pendente.
- Pagamentos não podem ser negativos, zerados, superiores ao saldo (quando não parcial) ou feitos em método inválido.
- O veículo só entra em manutenção uma vez ativa por registro e sai de manutenção por `release()`.

## 7. Regras de negócio identificadas e NÃO implementadas

| Regra | Relevância | Classe impactada |
| --- | --- | --- |
| Preço sazonal por calendário ou período | Permite tarifas diferentes em feriados, alta temporada e fins de semana. | `Vehicle`, `QuoteService`, `Reservation` |
| Condutor adicional | Exige validar idade/CNH de terceiros associados à locação. | `Reservation`, `Customer`, `DriverLicense` |
| Repasse de multas de trânsito | Pauta o responsável, prazo e cobrança de multas não relacionadas a avarias. | `Fine`, `Rental`, `Customer` |
| Análise de crédito ou score | Impede locação conforme política financeira externa ou interna. | `Customer`, `DelinquencyPolicy` |
| Programa de pontos | Concede ou resgata benefícios além dos descontos já existentes por locações realizadas. | `Customer`, `QuoteService` |
| Upgrade automático de categoria | Troca categoria pelo cliente/funcionário conforme disponibilidade e elegibilidade. | `Vehicle`, `Reservation`, `VehicleService` |
| Restrição de viagens interestaduais ou internacionais | Impede ou cobra autorização especial no contrato de locação. | `Rental`, `Reservation`, `Branch` |
| Bloqueio por recall | Impede locação de veículo com recall ou manutenção crítica pendente. | `Vehicle`, `Maintenance` |

Há ainda integrações previstas, mas não efetivadas no fluxo padrão: `RentalService` usa fakes injetados pela fábrica e não recebe `CustomerService.validate_eligibility()`/`PaymentService` reais. Os serviços externos corretos existem, mas não substituem os fakes em `backend/rentals/services/factories.py`.

## 8. Funcionalidades

### CRUD básico

| Funcionalidade | Perfil | Endpoint | Tela |
| --- | --- | --- | --- |
| Consultar/criar/editar/excluir filial | Gerente/atendente conforme API/bypass | `GET/POST /api/fleet/branches`, `GET/PATCH/DELETE /api/fleet/branches/<id>` | `/fleet/vehicles` inclui gestão de filial |
| Consultar/criar/editar/excluir veículo | Funcionário | `GET/POST /api/fleet/vehicles`, `GET/PATCH/DELETE /api/fleet/vehicles/<id>` | `/fleet/vehicles` |
| Consultar/criar/editar/excluir clientes; bloquear/desbloquear | Funcionário | `GET/POST /api/customers/customers`, `GET/PUT/DELETE /api/customers/customers/<id>`, `POST .../<id>/block`, `POST .../<id>/unblock` | `/customers` |
| Consultar/criar/editar/excluir seguros | Funcionário | `GET/POST /api/customers/insurances`, `GET/PUT/DELETE /api/customers/insurances/<id>` | `/customers/insurances` |
| Consultar/criar/editar/inativar funcionário | Gerente | `GET/POST /api/accounts/employees`, `GET/PATCH/DELETE /api/accounts/employees/<id>` | `/accounts/employees` |
| Consultar disponibilidade da frota | Funcionário | `GET /api/fleet/availability` | `/fleet/availability` |

Clientes com reservas ou locações não podem ser excluídos; seguros usados em reservas também são preservados. Para esses casos, bloqueie o cliente ou edite o cadastro existente.

### Funcionalidades além do CRUD

| Funcionalidade | Perfil | Endpoint | Tela |
| --- | --- | --- | --- |
| Login JWT e renovação | Qualquer usuário com credencial | `POST /api/auth/login/`, `POST /api/auth/refresh/` | `/login` |
| Consultar perfil autenticado | Funcionário ou cliente ativo | `GET /api/auth/me/` | Cabeçalho da aplicação |
| Criar conta de cliente | Novo cliente | `POST /api/auth/customer/register/` | API de autenticação |
| Consultar/cotar orçamento | Funcionário | `POST /api/customers/quote` e `POST /api/reservations/quote` | `/customers/quote` |
| Criar reserva | Funcionário autenticado | `POST /api/reservations` | `/reservations/new` |
| Consultar reservas | Funcionário autenticado | `GET /api/reservations` | `/reservations` |
| Consultar reserva | Funcionário autenticado | `GET /api/reservations/<id>` | Front-end chama API |
| Cancelar reserva e cotar cancelamento | Funcionário autenticado | `GET/POST /api/reservations/<id>/cancel` | `/reservations/:id/cancel` |
| Retirada da locação | Funcionário autenticado | `POST /api/rentals/<id>/pick-up` | `/rentals/:id/pick-up` |
| Devolução da locação | Funcionário autenticado | `POST /api/rentals/<id>/return` | `/rentals/:id/return` |
| Finalização da locação | Funcionário autenticado | `POST /api/rentals/<id>/finalize` | Tela de locações |
| Consultar locações e alertas de atraso | Funcionário autenticado | `GET /api/rentals` | `/rentals` |
| Registrar vistoria de saída/entrada | Funcionário | `POST /api/fleet/inspections` | `/fleet/inspections` |
| Registrar/liberar manutenção | Funcionário | `POST /api/fleet/maintenance`, `POST /api/fleet/maintenance/<id>/release` | `/fleet/maintenance` |
| Registrar pagamentos e caução | Funcionário | `POST /api/finance/payments` | `/finance/payments` |
| Consultar extrato da locação | Funcionário da filial permitida | `GET /api/finance/rentals/<id>/statement` | Front-end de pagamentos |
| Consultar/pagar multas | Funcionário da filial permitida | `GET /api/finance/fines`, `POST /api/finance/fines/<id>/pay` | `/finance/fines` |
| Relatório de faturamento | Gerente | `GET /api/finance/reports/billing` | `/finance/billing` |
| Consultar histórico do cliente | Funcionário; cliente apenas o próprio histórico | `GET /api/customers/customers/<id>/rentals` | `/customers/:id/history`, `/my/history` |
| Consultar relatório de atrasos | Funcionário | `GET /api/customers/reports/overdue` | `/customers/overdue` |

## 9. Tratamento de exceções

Todas as exceções personalizadas herdam de `GiroException`, em `backend/core/domain/exceptions.py`.

| Exceção | Módulo | Quando é lançada | Origem |
| --- | --- | --- | --- |
| `ConflictingReservationException` | rentals | Já existe reserva conflitante | `ReservationService.create()` |
| `InvalidStateTransitionException` | rentals | Transição de reserva ou locação não permitida | `Rental.transition_to()`, `Reservation.transition_to()` |
| `CancellationDeadlineExceededException` | rentals | Cancelamento após retirada ou depois do prazo | `ReservationService._validate_cancellable()` |
| `InsufficientDepositException` | rentals | Caução inferior ao mínimo | `RentalService.pick_up()` |
| `PendingInspectionException` | rentals | Vistoria de saída/entrada inexistente ou divergente | `RentalService.pick_up()`, `return_vehicle()` |
| `VehicleUnavailableException` | rentals/fleet | Veículo não operacional ou estado incompatível | `Vehicle.mark_reserved()`, `mark_rented()` |
| `QuoteChangedException` | rentals | Total aceito difere do novo orçamento | `ReservationService.create()` |
| `CustomerIneligibleException` | rentals | Elegibilidade não confirmada | `RentalService.pick_up()` |
| `DatabaseContentionException` | rentals | SQLite bloqueado/ocupado na reserva | `ReservationService.create()` |
| `RentalNotFoundException` | rentals | Locação inexistente | `RentalService` |
| `PendingBalanceException` | rentals | Finalização com saldo pendente | `RentalService.finalize()` |
| `IntegrationNotConfiguredException` | rentals | Dependência financeira/consulta não configurada | `RentalService` |
| `ReservationNotFoundException` | rentals | Reserva inexistente | `ReservationService.cancel()` |
| `ExpiredLicenseException` | customers | CNH vencida antes do fim da locação | `CustomerService.validate_eligibility()` |
| `IncompatibleLicenseCategoryException` | customers | Categoria da CNH incompatível | `CustomerService.validate_eligibility()` |
| `MinimumAgeException` | customers | Cliente menor que a idade mínima | `CustomerService.validate_eligibility()` |
| `CustomerNotFoundException` | customers | Cliente inexistente | `QuoteService.simulate()` |
| `InsuranceNotFoundException` | customers | Seguro inexistente | `QuoteService.simulate()` |
| `AccessDeniedException` | accounts | Usuário/ação não autorizado ou funcionário inativo | `AuthService`, `Employee`, `finance/services/access.py` |
| `InvalidCredentialsException` | accounts | Login inválido | `LoginView` |
| `EmployeeNotFoundException` | accounts | Funcionário inexistente | `EmployeeService` |
| `InvalidRoleException` | accounts | Perfil fora de `MANAGER`/`ATTENDANT` | `role_for()` |
| `SelfManagementException` | accounts | Funcionário tenta desativar ou rebaixar a si mesmo | `Employee.change_role()`, `deactivate()` |
| `DuplicateEmployeeException` | accounts | E-mail ou usuário já cadastrado | `EmployeeService.create()/update()` |
| `DelinquentCustomerException` | finance | Existe dívida ou multa pendente | `DelinquencyPolicy.ensure_can_rent()` |
| `InvalidAmountException` | finance | Valor inválido | domínio financeiro e pagamentos |
| `InvalidPaymentMethodException` | finance | Método fora de `CASH/CARD/PIX/DEPOSIT` | `PaymentService` |
| `DebtAlreadyPaidException` | finance | Tentativa de pagamento em dívida quitada | `Debt.pay()` |
| `OverpaymentException` | finance | Pagamento maior que o saldo devido | `PaymentAllocator.allocate()` |
| `NothingToSettleException` | finance | Não há débito aberto | `PaymentAllocator.allocate()` |
| `FineNotFoundException` | finance | Multa inexistente | `FineService.pay()` |
| `InvalidPeriodException` | finance | Período final não posterior ao inicial | `BillingCalculator.build()` |

Mensagens exibidas são os `default_detail` das próprias classes, salvo chamadas que fornecem texto específico, como saldo pendente ou idade mínima.

O DRF usa `core/api/exception_handler.py` como handler global. `GiroException` vira resposta JSON com `code`, `detail` e, quando existir, `fields`; erros comuns de autenticação, validação, recurso não encontrado e acesso negado também recebem `code/detail/fields` em português ou em formato padronizado.

No React, `ApiError` preserva `detail`, `code`, `status` e `fields` em `frontend/src/shared/api/client.ts`. As telas usam componentes `Feedback` ou status de campos para exibir o erro. Validação de dados via DRF também passa pelo handler e não substitui as regras de domínio.

## 10. Persistência

SQLite é configurado em `backend/config/settings.py` no arquivo `backend/db.sqlite3`. Testes usam `backend/test_db.sqlite3`.

Entidades persistidas:

- branches, veículos e subclasses, vistorias e manutenções;
- clientes e CNHs;
- seguros básicos/completos;
- reservas e locações;
- funcionários vinculados a usuários Django;
- pagamentos, cobranças, multas e cauções.

Os dados são carregados pelas migrations e pelo comando `seed_all`:

1. `migrate` cria e atualiza as tabelas.
2. `seed_all` chama `seed_base`, que cria filiais, veículos, clientes, CNHs, seguros e funcionários.
3. `seed_all` cria vínculos de usuário, senhas, locações financeiras passadas e dados de demonstração.
4. Na inicialização da aplicação não há carregamento automático global de dados; os catálogos são consultados pelo ORM. Para repovoar um banco vazio ou existente, execute `seed_all`.

O banco substitui armazenamento em arquivos e conserva as entidades entre execuções. Repositórios em `rentals/repositories/`, `finance/repositories/` e `accounts/repositories/` isolam parte do domínio das classes Django; `persistence/` em `rentals` contém os models específicos dessa área.

Os cálculos monetários usam `Decimal` e o helper `to_money()` em `core/domain/money.py`, que arredonda para centavos com `ROUND_HALF_UP`.

## 11. Autenticação e autorização

O login usa `djangorestframework-simplejwt`.

- `/api/auth/login/`: access token válido por 8 horas e refresh válido por 1 dia.
- `/api/auth/refresh/`: renovação do access token.
- `/api/auth/me/`: identifica o funcionário e sua filial.

O React salva os tokens em `localStorage`, usa `Authorization: Bearer`, renova o access token e desloga o usuário no retorno 401 sem atualização possível.

| Permissão | Gerente (`MANAGER`) | Atendente (`ATTENDANT`) | Cliente (`CUSTOMER`) |
| --- | --- | --- | --- |
| Login | Sim | Sim | Sim, após criar conta de cliente com CPF, e-mail e senha |
| Cadastrar/alterar funcionário | Sim, `IsManager` | Não | Não |
| Relatório de faturamento | Sim, `IsManager` | Não | Não |
| Operar outra filial | Sim | Não | Não |
| Operar própria filial | Sim | Sim | Não |
| Pagamentos e multas | Sim | Sim, restrito à própria filial | Não |
| Vistorias/frota/reservas | Conforme endpoint e bypass | Conforme endpoint e bypass | Não |
| Consultar histórico | Sim | Sim | Apenas o próprio |

As classes reais são `IsEmployee`, `IsCustomer`, `IsEmployeeOrCustomer`, `IsManager`, `IsAttendant` e `IsSameBranch` em `backend/accounts/permissions.py`. `CUSTOMER` é um perfil de cliente autenticado, separado dos perfis de funcionário `MANAGER` e `ATTENDANT`.

## 12. Situações de risco

### Situação 1 – Reserva simultânea do mesmo veículo

- **Situação:** dois atendentes criam reservas que se sobrepõem para o mesmo `Vehicle` e no mesmo intervalo.
- **Problema:** consultas de disponibilidade isoladas não bastam para proteger confirmações concorrentes.
- **Mitigação:** a reserva bloqueia a linha do veículo com `select_for_update()` dentro da transação, verifica conflitos e cria reserva/locação antes de liberar o bloqueio. SQLite usa transação `IMMEDIATE` e converte contenção em `DatabaseContentionException`; retirada, devolução e cancelamento também bloqueiam a locação/reserva correspondente.
- **Classes envolvidas:** `ReservationService`, `ReservationRepository`, `Reservation`, `Rental`, `Vehicle`.

### Situação 2 – Devolução sem vistoria de saída

- **Situação:** uma retirada é solicitada sem vistoria de saída ou com o `inspection_id` incorreto.
- **Problema:** `RentalService.pick_up()` obtém a vistoria pelo tipo `EXIT` e compara o ID informado.
- **Impacto:** veículo pode não entrar em `PICKED_UP`; danos anteriores não ficam registrados corretamente.
- **Mitigação:** implementada por `PendingInspectionException` antes da mudança do estado e antes de liberar o veículo para aluguel.
- **Classes envolvidas:** `RentalService`, `Rental`, `Inspection`, `Vehicle`.

### Situação 3 – Devolução atrasada com veículo já reservado

- **Situação:** uma locação ultrapassa a previsão e outra reserva futura usa o mesmo veículo.
- **Problema:** `verify_overdue()` muda locações `PICKED_UP` atrasadas em mais de uma hora para `OVERDUE` e `overdue_alerts()` identifica reservas futuras e veículos equivalentes.
- **Impacto:** o veículo não fica livre no horário futuro e pode haver conflito operacional.
- **Mitigação:** implementada parcialmente por `RentalService.verify_overdue()`, transição `OVERDUE` e alerta de reservas afetadas com equivalentes disponíveis. Não há reatribuição automática nem remoção da reserva original.
- **Classes envolvidas:** `RentalService`, `Rental`, `Reservation`, `VehicleService`, `Vehicle`.

### Situação 4 – Erro de arredondamento monetário

- **Situação:** o sistema calcula diária, seguro, descontos, multas e saldo em valores decimais.
- **Problema:** uso de `float` poderia acumular imprecisão em `subtotal`, `discount_amount`, caução e alocações.
- **Impacto:** divergências de centavos, cobrança ou liberação incorreta.
- **Mitigação:** implementada por `core/domain/money.py` e `to_money()`, usando `Decimal` e `ROUND_HALF_UP`; campos financeiros usam `DecimalField` com duas casas. Métodos financeiros chamam o mesmo helper.
- **Classes envolvidas:** `to_money`, `QuoteBreakdown`, `Debt`, `Deposit`, `PaymentAllocator`.

### Situação 5 – Falha parcial na devolução

- **Situação:** o sistema cria cobranças, multas e altera o veículo após uma falha no meio da devolução.
- **Problema:** sem transação única, os registros podem ficar parcialmente persistidos.
- **Impacto:** locação ainda reservada ou devolvida, cobrança perdida e veículo em estado inconsistente.
- **Mitigação:** `RentalService.return_vehicle()` envolve a operação em `transaction.atomic()`, bloqueia a locação e o veículo e registra cobranças, abatimento da caução, multas e estado no mesmo bloco. O rollback cobre falhas nos serviços locais; compensação externa não existe.
- **Classes envolvidas:** `RentalService`, `Rental`, `Vehicle`, `FineService`, `PaymentService`.

## 13. Divisão do trabalho

A divisão abaixo combina os autores confirmados pelo histórico Git e a responsabilidade descrita pelo plano colado. Os nomes completos, faltantes em commits, são marcados para confirmar.

| Integrante | Responsabilidade confirmada pelo git/código | Matrícula |
| --- | --- | --- |
| I1 – Manoel Cândido | Base técnica, módulo `rentals`, estados, reservas, locações, serviços e integração inicial | 20250032752 |
| I2 – Maria Fernanda | Módulo `fleet`, subclasses de veículo, filiais, vistorias, manutenção e telas da frota | 20250016150 |
| I3 – Kauã Campos | Módulo `customers`, clientes, CNH, seguros, orçamento e telas relacionadas | 20250029793 |
| I4 – João Vitor Guimarães | `accounts`, autenticação JWT, permissões, `finance`, seed, documentação UML e testes | 20250028983 |

Situações de risco:

- I1: reserva simultânea e estados da locação.
- I2: vistoria de saída/entrada e manutenção.
- I3: elegibilidade, seguro e avaria.
- I4: arredondamento, transações financeiras e devolução parcial.
