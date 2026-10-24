/**
 * A row of action buttons, main action last. Desktop: one row, pushed to the right. Phone and
 * tablet (the `compact` variant, the same rule that turns dialogs into sheets): full-width
 * buttons stacked with the main action on top. Empty spacer divs drop out when stacked.
 */
export const actionsClass =
  'flex flex-wrap items-center justify-end gap-2 compact:flex-col-reverse compact:flex-nowrap compact:items-stretch compact:[&>:empty]:hidden';
