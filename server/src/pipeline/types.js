/**
 * Every parser turns its own format into this one shape, so later steps never care where data came from.
 *
 * @typedef {object} ParsedTransaction
 * @property {'csv'|'sms'} source
 * @property {string} occurredOn       Date as YYYY-MM-DD
 * @property {number} amountPaise      Whole number of paise, always positive
 * @property {'debit'|'credit'} direction
 * @property {string} description
 * @property {string|null} reference   Bank or UPI reference number, if there is one
 *
 * @typedef {object} ParseError
 * @property {number} line             Line number in the original input, starting at 1
 * @property {string} message
 *
 * @typedef {object} ParseResult
 * @property {ParsedTransaction[]} transactions
 * @property {ParseError[]} errors     Bad lines are reported here. They never stop the good ones.
 */
export {};
