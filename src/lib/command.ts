export class CommandError extends Error {
  constructor(
    message: string,
    readonly uncertain: boolean,
    readonly code = '',
  ) {
    super(message);
  }
}
const messages: Record<string, string> = {
  INVALID_STOCK_COMMAND: 'Review the stock movement type and reason.',
  INVALID_PAYMENT: 'Review the actual supplier payment details.',
  INVALID_BATCH: 'Review the measured batch inputs and output.',
  INVALID_REGISTER_MOVEMENT:
    'Enter a positive amount and reason for the actual cash movement.',
  STALE_SETTINGS:
    'Business settings changed. Reload settings and review the latest profile before saving.',
  STALE_EXPENSE_CATEGORY:
    'This category changed. Select it again and review its latest details.',
  INVALID_SETTINGS:
    'Review the business contact details, receipt text and payment default.',
  INVALID_STORE_LOGO: 'Choose a valid store logo uploaded for this store.',
  INVALID_EXPENSE_CATEGORY:
    'Enter a category name, classification and active status.',
  INVALID_CATEGORY_ORDER:
    'Category order must be a whole number from 0 to 9999.',
  ACTUAL_EXPENSE_REQUIRED: 'Confirm that the expense was actually paid.',
  ACTUAL_EXPENSE_REVERSAL_REQUIRED:
    'Confirm the actual correction and any restored cash.',
  INVALID_EXPENSE:
    'Review the expense amount, classification, method and actual payment date.',
  INVALID_EXPENSE_SHIFT:
    'Link only actual Cash paid during the selected open shift, and choose an open drawer for restored cash.',
  INVALID_EXPENSE_RECEIPT:
    'Attach a valid private receipt uploaded for this expense.',
  EXPENSE_CATEGORY_NOT_ACTIVE: 'Select an active expense category.',
  EXPENSE_ALREADY_REVERSED:
    'This expense was already reversed. Review its history.',
  ACTUAL_REFUND_REQUIRED:
    'Confirm that the actual refund was made outside the app.',
  EXCESS_REFUND:
    'This exceeds the original payment less previously recorded refunds.',
  SAFE_UNOPENED_REQUIRED:
    'Confirm that an actual unused unopened item is safe to return.',
  STALE_RETURN_UNIT:
    'The item unit changed. Review the original consumption before returning stock.',
  STALE_QUOTE:
    'A price or recipe changed. Refresh the menu, remove the affected draft line and add it again before collecting payment.',
  INVALID_CHECKOUT:
    'Review the cart, recorded payment and amount due before posting.',
  SHIFT_ALREADY_OPEN:
    'You already have an open drawer. Review it before opening another shift.',
  SHIFT_CLOSED:
    'This drawer is closed or unavailable. Refresh the shift history.',
  OWN_SHIFT_REQUIRED:
    'Only this drawer’s cashier can record its closing count.',
  DISCREPANCY_NOTE_REQUIRED:
    'Enter a note explaining the difference between counted and expected cash.',
  INSUFFICIENT_DRAWER_CASH:
    'The expected drawer cash is insufficient. Record actual added cash before a payout.',
  STALE_CATALOG:
    'This menu record changed. Close the editor and review its current details before saving again.',
  STALE_RECIPE:
    'This recipe draft changed. Reload and review its current version.',
  IMMUTABLE_RECIPE:
    'Activated recipe versions cannot be edited. Create a new draft version.',
  ACTIVE_RECIPE_USES_ITEM:
    'Retire active recipes referencing this item before archiving or changing its unit/type.',
  CYCLIC_RECIPE:
    'Prepared-item recipes cannot consume themselves, directly or through another active recipe.',
  RECIPE_NOT_ACTIVE:
    'This production recipe is no longer active. Select the current version.',
  INVALID_RECIPE_INPUT:
    'An ingredient or its base unit changed. Review and save a new draft before activation.',
  INVALID_PRODUCT_IMAGE:
    'Choose a valid product photo uploaded for this product.',
  INVALID_BATCH_INPUTS:
    'Record each ingredient from the selected recipe exactly once.',
  INSUFFICIENT_STOCK:
    'There is not enough stock. Refresh the item and review the quantity.',
  IDEMPOTENCY_CONFLICT:
    'This request key was already used with different details. Review the original transaction.',
  STALE_COUNT:
    'Stock or its base unit changed after the count began. Start a fresh count and measure again.',
  STALE_PURCHASE:
    'This purchase draft changed or was posted. Reload and review it before continuing.',
  STALE_PURCHASE_UNIT:
    'An item base unit changed. Edit and save the draft with the correct units before posting.',
  BASE_UNIT_LOCKED: 'The base unit cannot change after a stock movement.',
  STOCK_REMAINS:
    'Use or dispose of the remaining stock before archiving this item.',
  OWNER_REQUIRED:
    'Your current account does not have active owner access to this store.',
  ITEM_NOT_ACTIVE:
    'An inventory item is unavailable or archived. Refresh and review your selection.',
  SUPPLIER_NOT_ACTIVE: 'The selected supplier is unavailable or archived.',
  INVALID_CONVERSION:
    'Use a compatible measured conversion. Pieces require whole-number factors.',
  CONVERSION_NOT_FOUND:
    'The selected unit is no longer configured for this item. Review the draft.',
  INVALID_QUANTITY:
    'Enter a valid quantity with at most six decimals; pieces must be whole numbers.',
  INVALID_VALUE:
    'Enter a valid non-negative PHP amount with at most two decimals.',
  ZERO_VALUE_ACK_REQUIRED:
    'Acknowledge zero valuation before receiving stock with no value.',
  OPENING_ALREADY_POSTED:
    'This item already has stock history. Use an adjustment or purchase instead.',
  INVALID_COUNT_STATE:
    'This count has already been posted or is no longer available.',
  INVALID_COUNT_LINES: 'Include each item in the captured count exactly once.',
  EXCESS_PAYMENT:
    'The amount exceeds the outstanding payable or available supplier credit.',
  EXCESS_RETURN:
    'The return exceeds the original receipt quantity less earlier returns.',
  UNSAFE_REVERSAL:
    'This receipt has later stock activity, payments or returns. Use a compensating return or adjustment.',
  INVALID_PURCHASE_STATE:
    'This purchase is not in a state that permits this action. Refresh its history.',
  EMPTY_PURCHASE: 'Add at least one item before posting this purchase.',
  REASON_REQUIRED: 'Enter a reason for this operation.',
  '23505':
    'A record with these details already exists. Check the SKU and unit labels.',
  '23514': 'A value is outside the allowed limits. Review the entered details.',
  '23503': 'A referenced record is unavailable or belongs to another store.',
};
export async function commandResult<T>(
  request: PromiseLike<{
    data: T | null;
    error: { message: string; code: string } | null;
  }>,
): Promise<NonNullable<T>> {
  try {
    const { data, error } = await request;
    if (error)
      throw new CommandError(
        messages[error.message] ?? messages[error.code] ?? error.message,
        ![
          'P0001',
          '22023',
          '22P02',
          '23502',
          '23503',
          '23505',
          '23514',
          '42501',
          '40001',
          '40P01',
        ].includes(error.code),
        messages[error.message] ? error.message : error.code,
      );
    if (data == null)
      throw new CommandError(
        'No confirmed result was returned. Retry the same request.',
        true,
      );
    return data;
  } catch (error) {
    if (error instanceof CommandError) throw error;
    throw new CommandError(
      error instanceof Error ? error.message : 'Request interrupted.',
      true,
    );
  }
}
