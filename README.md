# TradingView OHLC Crawler

Script crawl giá TradingView bằng TypeScript. Log dữ liệu OHLC 1 phút:
- **Giá mở cửa** (Open)
- **Giá đóng cửa** (Close)
- **Giá cao nhất** (High)
- **Giá thấp nhất** (Low)

## Cài đặt

```bash
npm install
```

## Chạy

```bash
# Mặc định: BINANCE:BTCUSDT, 5 nến
npm run crawl

# Một symbol và số nến
npm run crawl BINANCE:ETHUSDT 10

# Nhiều cặp symbol (cách nhau bằng dấu phẩy)
npm run crawl BINANCE:BTCUSDT,BINANCE:ETHUSDT,BINANCE:BNBUSDT 5

# Nhiều cặp symbol (cách nhau bằng khoảng trắng)
npm run crawl BINANCE:BTCUSDT BINANCE:ETHUSDT BINANCE:BNBUSDT 5

# Chế độ watch - cập nhật mỗi 10 giây
npm run crawl BINANCE:BTCUSDT BINANCE:ETHUSDT 5 --watch
```

## Crawl theo khoảng thời gian

```bash
# Theo giờ trong ngày (HH:mm)
npm run crawl BINANCE:BTCUSDT --from "5:00" --to "6:00"

# Theo ngày giờ đầy đủ (YYYY-MM-DD HH:mm)
npm run crawl BINANCE:BTCUSDT --from "2024-03-11 05:00" --to "2024-03-11 06:00"

# Theo Unix timestamp (seconds)
npm run crawl BINANCE:BTCUSDT.P,BINANCE:ETHUSDT.P --from 1773219600 --to 1773220200 --output data.csv

# Theo Unix timestamp (milliseconds)
npm run crawl BINANCE:BTCUSDT --from 1710140400000 --to 1710144000000

# Nhiều symbol với khoảng thời gian
npm run crawl BINANCE:BTCUSDT,BINANCE:ETHUSDT --from "9:00" --to "9:30"
```

## Lưu vào file CSV

```bash
# Lưu vào file CSV
npm run crawl -- BINANCE:BTCUSDT --output data.csv

# Hoặc dùng -o
npm run crawl -- BINANCE:BTCUSDT -o data.csv

# Kết hợp với time range
npm run crawl -- BINANCE:BTCUSDT --from "8:00" --to "9:00" -o btc_1h.csv

# Nhiều symbol (gộp vào 1 file)
npm run crawl -- BINANCE:BTCUSDT,BINANCE:ETHUSDT -o crypto.csv
```

**Format CSV:**
```csv
symbol,timestamp,datetime,open,high,low,close,volume
BINANCE_BTCUSDT,1710140400,2024-03-11T05:00:00.000Z,97500.5,97535.0,97495.0,97520.3,125.45
```

## Ví dụ output

```
📊 BTC/USDT | Nến 1 phút | 2025-03-11T10:30:00.000Z
────────────────────────────────────────────────────────────
  Giá mở cửa (Open):     97500.5
  Giá đóng cửa (Close):  97520.3
  Giá cao nhất (High):   97535.0
  Giá thấp nhất (Low):   97495.0
  Khối lượng (Volume):   125.45
────────────────────────────────────────────────────────────
```

## Symbol format

Dùng format TradingView: `EXCHANGE:SYMBOL`
- Crypto: `BINANCE:BTCUSDT`, `COINBASE:BTCUSD`
- Forex: `FX:EURUSD`
- Cổ phiếu: `NASDAQ:AAPL`
