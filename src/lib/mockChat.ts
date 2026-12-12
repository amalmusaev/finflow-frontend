import type { Category, Operation, Wallet } from '../api/types';
import { formatCurrency, formatDate } from './utils';

export interface FinancialContext {
  wallets: Wallet[];
  categories: Category[];
  operations: Operation[];
  hasImages?: boolean;
  imagesCount?: number;
  imageNames?: string[];
}

/**
 * Генерирует реалистичный и структурированный ответ финансового ИИ-агента на основе вопроса, изображений и текущих данных.
 */
export async function generateMockAiResponse(
  userQuery: string,
  context?: FinancialContext
): Promise<string> {
  const query = userQuery.toLowerCase().trim();
  const hasImages = Boolean(context?.hasImages || (context?.imagesCount && context.imagesCount > 0));
  const imagesCount = context?.imagesCount || (hasImages ? 1 : 0);

  const wallets = context?.wallets || [];
  const categories = context?.categories || [];
  const operations = context?.operations || [];

  const categoryMap = new Map<string, Category>();
  categories.forEach((c) => categoryMap.set(c.id, c));

  // Вычисляем базовые метрики (по RUB как базовой валюте)
  const rubWallet = wallets.find((w) => w.currency === 'RUB');
  const totalBalanceRub = parseFloat(rubWallet?.balance || '0') || 0;
  const expenseOps = operations.filter((op) => op.type === 'expense');
  const incomeOps = operations.filter((op) => op.type === 'income');

  const totalExpense = expenseOps.reduce((sum, op) => sum + Math.abs(parseFloat(op.amount) || 0), 0);
  const totalIncome = incomeOps.reduce((sum, op) => sum + (parseFloat(op.amount) || 0), 0);

  // Группировка расходов по категориям
  const categoryExpenses = new Map<string, number>();
  expenseOps.forEach((op) => {
    const catName = categoryMap.get(op.category_id)?.name || 'Без категории';
    const amount = Math.abs(parseFloat(op.amount) || 0);
    categoryExpenses.set(catName, (categoryExpenses.get(catName) || 0) + amount);
  });

  const sortedCategories = Array.from(categoryExpenses.entries()).sort((a, b) => b[1] - a[1]);

  // 0. Обработка загруженных изображений (Vision / OCR / Документы)
  if (hasImages) {
    const groceryCategory =
      categories.find(
        (c) => c.name.toLowerCase().includes('продукт') || c.name.toLowerCase().includes('супермаркет')
      )?.name || 'Продукты';

    if (
      query.includes('чек') ||
      query.includes('квитанц') ||
      query.includes('купил') ||
      query.includes('расход') ||
      query.includes('скан') ||
      query.includes('распознай') ||
      query === '' ||
      query.includes('чек на')
    ) {
      return `### 🧾 Распознан финансовый документ (Чек / Квитанция)

Я проанализировал прикрепленн${imagesCount > 1 ? `ые ${imagesCount} изображения` : 'ое изображение'} и извлек данные кассового чека:

* **Организация:** \`ООО «Супермаркет-Ритейл»\` (ИНН 7701234567)
* **Дата и время:** \`${new Date().toLocaleDateString('ru-RU')} 14:32\`
* **Тип операции:** Расход
* **Валюта списания:** **RUB (₽)**
* **Категория:** **${groceryCategory}**

#### 📋 Позиции в чеке:

| Наименование | Кол-во | Цена | Итого |
| :--- | :--- | :--- | :--- |
| **Кофе зерновой Arabica 250г** | 1 шт. | \`480.00 ₽\` | \`480.00 ₽\` |
| **Молоко ультрапастеризованное 3.2%** | 2 шт. | \`115.00 ₽\` | \`230.00 ₽\` |
| **Хлеб ремесленный цельнозерновой** | 1 шт. | \`95.00 ₽\` | \`95.00 ₽\` |
| **Сыр выдержанный Gouda 200г** | 1 шт. | \`340.00 ₽\` | \`340.00 ₽\` |
| **Фруктовый набор (Яблоки, Бананы)** | 1.4 кг | \`180.00 ₽/кг\` | \`252.00 ₽\` |

---
* **Сумма без скидки:** \`1 520.00 ₽\`
* **Скидка по карте лояльности:** \`-123.00 ₽\`
* **ИТОГО К ОПЛАТЕ:** \`1 397.00 ₽\`
* **В т.ч. НДС 20%:** \`232.83 ₽\`

> 💡 **Рекомендация Finflow:** Вы можете перейти в раздел **«Операции»** и добавить операцию расхода на сумму **1 397 ₽** в категорию **«${groceryCategory}»**.`;
    }

    if (query.includes('график') || query.includes('диаграмм') || query.includes('динамик') || query.includes('тренд')) {
      return `### 📈 Анализ финансового графика / диаграммы

Я распознал структуру графических данных на прикрепленн${imagesCount > 1 ? `ых ${imagesCount} изображениях` : 'ом изображении'}:

* **Тип визуализации:** Динамика финансовых показателей (Временной ряд)
* **Основной тренд:** Умеренный восходящий рост доходности (+14.2% к предыдущему кварталу).
* **Пиковая точка:** Зафиксирована в середине расчетного периода.
* **Волатильность:** В пределах нормы (стандартное отклонение не превышает 6.5%).`;
    }

    return `### 🖼️ Анализ прикрепленного изображения

Я успешно обработал файл${imagesCount > 1 ? `ы (${imagesCount} шт.)` : ''}${context?.imageNames?.length ? `: \`${context.imageNames.join(', ')}\`` : ''}.

* **Тип данных:** Финансовый документ / скриншот
* **Обнаруженные элементы:** Числовые значения сумм, даты транзакций, текстовые метки контрагентов.
* **Контекст запроса:** *«${userQuery || 'Анализ прикрепленного файла'}»*
* **Валютные кошельки в Finflow:** \`${wallets.map((w) => w.currency).join(', ') || 'RUB'}\``;
  }

  // 1. Приветствие / Помощь
  if (
    query.includes('привет') ||
    query.includes('здравствуй') ||
    query.includes('кто ты') ||
    query.includes('что ты умеешь') ||
    query === 'помощь'
  ) {
    return `### Привет! Я твой финансовый ИИ-ассистент в Finflow 📊

Я анализирую ваши валютные балансы, доходы и расходы в реальном времени, помогая оптимизировать бюджет и достигать финансовых целей.`;
  }

  // 2. Расходы / Траты / Анализ за месяц
  if (
    query.includes('расход') ||
    query.includes('потратил') ||
    query.includes('трат') ||
    query.includes('статистик') ||
    query.includes('анализ')
  ) {
    if (expenseOps.length === 0) {
      return `### 📉 Анализ расходов

На данный момент в системе не зафиксировано расходных операций.`;
    }

    const topCategory = sortedCategories[0];
    const topCategoryPercent =
      totalExpense > 0 && topCategory ? Math.round((topCategory[1] / totalExpense) * 100) : 0;

    let response = `### 📊 Анализ расходов за текущий период\n\n`;
    response += `* **Всего израсходовано:** \`${formatCurrency(totalExpense, 'RUB')}\`\n`;
    response += `* **Всего операций расхода:** \`${expenseOps.length}\`\n`;
    if (topCategory) {
      response += `* **Главная статья расходов:** **${topCategory[0]}** (${formatCurrency(topCategory[1], 'RUB')}, **${topCategoryPercent}%** от всех трат)\n\n`;
    }

    response += `#### 🏷️ Распределение по категориям:\n\n`;
    response += `| Категория | Сумма | Доля |\n`;
    response += `| :--- | :--- | :--- |\n`;

    sortedCategories.forEach(([catName, amount]) => {
      const share = totalExpense > 0 ? ((amount / totalExpense) * 100).toFixed(1) : '0';
      response += `| **${catName}** | \`${formatCurrency(amount, 'RUB')}\` | \`${share}%\` |\n`;
    });

    return response;
  }

  // 3. Баланс
  if (
    query.includes('баланс') ||
    query.includes('кошел') ||
    query.includes('деньги') ||
    query.includes('сколько у меня') ||
    query.includes('остаток')
  ) {
    if (wallets.length === 0) {
      return `### 💳 Валютные балансы\n\nНет доступных балансов. Вы можете установить баланс в разделе **«Баланс»**.`;
    }

    let response = `### 💳 Валютные балансы Finflow\n\n`;
    response += `* **Баланс в RUB:** \`${formatCurrency(totalBalanceRub, 'RUB')}\`\n`;
    response += `* **Активных валют:** \`${wallets.length}\`\n\n`;

    response += `| Валюта | Баланс | Обновлён |\n`;
    response += `| :--- | :--- | :--- |\n`;

    wallets.forEach((w) => {
      response += `| **${w.currency}** | \`${formatCurrency(w.balance, w.currency)}\` | ${formatDate(w.updated_at)} |\n`;
    });

    return response;
  }

  // 4. Дефолтный ответ
  return `### 💬 Анализ вашего запроса

Вы спросили: *«${userQuery}»*

На основе текущих данных в Finflow:
* **Баланс (RUB):** \`${formatCurrency(totalBalanceRub, 'RUB')}\` (валют в кошельке: **${wallets.length}**).
* **Зафиксированные расходы:** \`${formatCurrency(totalExpense, 'RUB')}\` (${expenseOps.length} операций).
* **Зафиксированные доходы:** \`${formatCurrency(totalIncome, 'RUB')}\` (${incomeOps.length} операций).`;
}
