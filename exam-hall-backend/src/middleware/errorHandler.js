/**
 * Any controller can just `next(err)` or throw inside an async handler
 * wrapped by asyncHandler (see below), and it lands here instead of every
 * route needing its own try/catch boilerplate for formatting the response.
 */
export function errorHandler(err, req, res, next) {
  console.error(err);

  // MongoDB duplicate-key error (from a unique index -- email, rollNo,
  // or the hall/date/timeSlot booking constraint).
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {}).join(", ");
    return res.status(409).json({ message: `This ${field} is already in use or already booked.` });
  }

  const status = err.status || 500;
  res.status(status).json({ message: err.message || "Something went wrong." });
}

/** Wraps an async route handler so any thrown error/rejected promise is
 *  automatically forwarded to errorHandler, instead of crashing the process
 *  or needing try/catch in every single controller function. */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
