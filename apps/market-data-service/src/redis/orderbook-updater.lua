-- Redis Lua script for atomic orderbook updates
-- KEYS[1]: orderbook sorted set key (e.g., "ob:BTCUSDT:bids" or "ob:BTCUSDT:asks")
-- ARGV[1]: JSON array of price levels [{"price": "50000", "quantity": "1.5"}, ...]
-- ARGV[2]: sequence number
-- ARGV[3]: 'snapshot' or 'update'

local key = KEYS[1]
local levels = cjson.decode(ARGV[1])
local sequence = tonumber(ARGV[2])

-- Store sequence number
redis.call('SET', key .. ':seq', sequence)

-- Clear existing levels if full snapshot
if ARGV[3] == 'snapshot' then
  redis.call('DEL', key)
  redis.call('DEL', key .. ':qty')
end

-- Update price levels
-- ZADD uses: key, score, member
-- Store price as SCORE (for sorting), price as member, quantity in hash
for _, level in ipairs(levels) do
  local price = tonumber(level.price)  -- Convert to number for score
  local quantity = tonumber(level.quantity)
  
  if quantity == 0 then
    -- Remove price level
    redis.call('ZREM', key, price)
    redis.call('HDEL', key .. ':qty', tostring(price))
  else
    -- Add or update price level (score is price for sorting, member is also price)
    redis.call('ZADD', key, price, price)
    -- Store quantity in separate hash
    redis.call('HSET', key .. ':qty', tostring(price), quantity)
  end
end

-- Set expiry (5 minutes)
redis.call('EXPIRE', key, 300)
redis.call('EXPIRE', key .. ':seq', 300)
redis.call('EXPIRE', key .. ':qty', 300)

return sequence
