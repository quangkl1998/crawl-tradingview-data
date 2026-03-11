/**
 * Script crawl giá TradingView - OHLC 1 phút
 * Log: Giá mở cửa, giá đóng cửa, giá cao nhất, giá thấp nhất trong 1m
 */

import * as fs from 'fs';
import * as path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TradingView = require('@mathieuc/tradingview');

interface OHLCPeriod {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString();
}

function parseTimeArg(timeStr: string): number {
  const now = new Date();

  // Format: HH:mm hoặc H:mm (giờ hôm nay)
  if (/^\d{1,2}:\d{2}$/.test(timeStr)) {
    const [h, m] = timeStr.split(':').map(Number);
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
    return Math.floor(d.getTime() / 1000);
  }

  // Format: YYYY-MM-DD HH:mm
  if (/^\d{4}-\d{2}-\d{2} \d{1,2}:\d{2}$/.test(timeStr)) {
    const d = new Date(timeStr.replace(' ', 'T') + ':00');
    return Math.floor(d.getTime() / 1000);
  }

  // Format: YYYY-MM-DD (lấy 00:00)
  if (/^\d{4}-\d{2}-\d{2}$/.test(timeStr)) {
    const d = new Date(timeStr + 'T00:00:00');
    return Math.floor(d.getTime() / 1000);
  }

  // Unix timestamp (number only)
  if (/^\d+$/.test(timeStr)) {
    const num = parseInt(timeStr, 10);
    // Nếu > 10^12 thì là milliseconds, còn lại là seconds
    return num > 1e12 ? Math.floor(num / 1000) : num;
  }

  throw new Error(`Không nhận dạng được format thời gian: ${timeStr}`);
}

interface TimeRange {
  from: number;
  to: number;
  candleCount: number;
}

function logOHLC(period: OHLCPeriod, symbol: string): void {
  console.log('─'.repeat(60));
  console.log(`📊 ${symbol} | Nến 1 phút | ${formatTime(period.time)}`);
  console.log('─'.repeat(60));
  console.log(`  Giá mở cửa (Open):     ${period.open}`);
  console.log(`  Giá đóng cửa (Close):  ${period.close}`);
  console.log(`  Giá cao nhất (High):   ${period.high}`);
  console.log(`  Giá thấp nhất (Low):   ${period.low}`);
  console.log(`  Khối lượng (Volume):   ${period.volume}`);
  console.log('─'.repeat(60));
}

type PeriodData = Array<{
  time: number;
  open: number;
  close: number;
  max: number;
  min: number;
  volume: number;
}>;

interface CrawlOptions {
  symbols: string[];
  candleCount: number;
  watch: boolean;
  timeRange?: TimeRange;
  outputFile?: string;
}

function saveToCSV(
  filePath: string,
  symbol: string,
  periods: OHLCPeriod[],
  append: boolean = false
): void {
  const header = 'symbol,timestamp,datetime,open,high,low,close,volume\n';
  const rows = periods
    .map(
      (p) =>
        `${symbol},${p.time},${formatTime(p.time)},${p.open},${p.high},${p.low},${p.close},${p.volume}`
    )
    .join('\n');

  if (append && fs.existsSync(filePath)) {
    fs.appendFileSync(filePath, rows + '\n');
  } else {
    fs.writeFileSync(filePath, header + rows + '\n');
  }
}

function crawlOHLC(options: CrawlOptions): void {
  const { symbols, candleCount, watch, timeRange, outputFile } = options;
  let isFirstWrite = true;
  const client = new TradingView.Client();
  const chartState = new Map<
    string,
    { lastLogKey: string; lastWatchLog: number }
  >();
  const loggedSymbols = new Set<string>();

  function tryExit(): void {
    if (watch || loggedSymbols.size < symbols.length) return;
    console.log('\n✅ Hoàn tất. Nhấn Ctrl+C để thoát.\n');
    setTimeout(() => {
      client.end();
      process.exit(0);
    }, 500);
  }

  symbols.forEach((symbol) => {
    const chart = new client.Session.Chart();
    chartState.set(symbol, { lastLogKey: '', lastWatchLog: 0 });

    const marketOptions: { timeframe: string; range: number; to?: number } = {
      timeframe: '1',
      range: timeRange ? timeRange.candleCount : candleCount,
    };

    if (timeRange) {
      marketOptions.to = timeRange.to;
    }

    chart.setMarket(symbol, marketOptions);

    chart.onError((...err: unknown[]) => {
      console.error(`[${symbol}] Lỗi:`, ...err);
      loggedSymbols.add(symbol);
      tryExit();
    });

    chart.onSymbolLoaded(() => {
      console.log(`✅ Đã load: ${chart.infos.description}`);
    });

    chart.onUpdate(() => {
      if (!chart.periods || chart.periods.length === 0) {
        console.log(`[${symbol}] Chưa có dữ liệu...`);
        return;
      }

      const periods = chart.periods as PeriodData;
      const state = chartState.get(symbol)!;
      const newest = periods[0];

      const logKey = `${newest?.time}-${newest?.close}`;
      const now = Date.now();
      if (!watch && state.lastLogKey === logKey) return;
      if (watch && now - state.lastWatchLog < 10000) return;
      state.lastLogKey = logKey;
      if (watch) state.lastWatchLog = now;

      loggedSymbols.add(symbol);

      // Lọc theo time range nếu có
      let filteredPeriods: PeriodData;
      if (timeRange) {
        filteredPeriods = periods.filter(
          (p) => p.time >= timeRange.from && p.time <= timeRange.to
        );
        if (filteredPeriods.length === 0) {
          console.log(`\n⚠️  ${chart.infos.description}: Không có nến trong khoảng thời gian đã chọn`);
          console.log(`   Dữ liệu nhận được: ${periods.length} nến`);
          if (periods.length > 0) {
            console.log(`   Từ: ${formatTime(periods[periods.length - 1].time)}`);
            console.log(`   Đến: ${formatTime(periods[0].time)}`);
          }
          tryExit();
          return;
        }
      } else {
        filteredPeriods = periods.slice(0, candleCount);
      }

      // Sắp xếp theo thời gian tăng dần
      filteredPeriods = [...filteredPeriods].sort((a, b) => a.time - b.time);

      const ohlcPeriods: OHLCPeriod[] = filteredPeriods.map((p) => ({
        time: p.time,
        open: p.open,
        high: p.max,
        low: p.min,
        close: p.close,
        volume: p.volume,
      }));

      console.log(`\n📈 ${chart.infos.description} | OHLC 1 phút (${ohlcPeriods.length} nến)\n`);

      ohlcPeriods.forEach((period) => {
        logOHLC(period, chart.infos.description);
      });

      // Lưu vào CSV nếu có output file
      if (outputFile) {
        const symbolName = symbol.replace(':', '_');
        saveToCSV(outputFile, symbolName, ohlcPeriods, !isFirstWrite);
        isFirstWrite = false;
        console.log(`💾 Đã lưu vào: ${outputFile}`);
      }

      tryExit();
    });
  });
}

// Parse args
// node crawl.js [symbols] [số nến] [--watch]
// node crawl.js [symbols] --from "5:00" --to "6:00"
// node crawl.js [symbols] --from "2024-03-11 05:00" --to "2024-03-11 06:00"

function extractArg(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  if (idx >= 0 && args[idx + 1]) {
    const val = args[idx + 1];
    args.splice(idx, 2);
    return val;
  }
  return null;
}

const args = process.argv.slice(2);

const watchIdx = args.indexOf('--watch');
const watch = watchIdx >= 0;
if (watchIdx >= 0) args.splice(watchIdx, 1);

const fromStr = extractArg(args, '--from');
const toStr = extractArg(args, '--to');
const outputFile = extractArg(args, '--output') || extractArg(args, '-o') || extractArg(args, '--o');

let timeRange: TimeRange | undefined;
if (fromStr && toStr) {
  const from = parseTimeArg(fromStr);
  const to = parseTimeArg(toStr);
  // Tính số nến + thêm buffer để đảm bảo lấy hết
  const candleCount = Math.ceil((to - from) / 60) + 10;
  timeRange = { from, to, candleCount };
}

let symbols: string[];
let count = 5;

if (args.length === 0) {
  symbols = ['BINANCE:BTCUSDT'];
} else if (args[0].includes(',')) {
  symbols = args[0].split(',').map((s) => s.trim()).filter(Boolean);
  if (args[1] && /^\d+$/.test(args[1])) count = parseInt(args[1], 10);
} else {
  const numericIdx = args.findIndex((a) => /^\d+$/.test(a));
  if (numericIdx >= 0) {
    symbols = args.slice(0, numericIdx);
    count = parseInt(args[numericIdx], 10);
  } else {
    symbols = args;
  }
}

if (symbols.length === 0) symbols = ['BINANCE:BTCUSDT'];

console.log(`\n🚀 Bắt đầu crawl giá TradingView`);
console.log(`   Symbols: ${symbols.join(', ')}`);
if (timeRange) {
  console.log(`   Thời gian: ${formatTime(timeRange.from)} → ${formatTime(timeRange.to)}`);
  console.log(`   Số nến dự kiến: ${timeRange.candleCount}`);
} else {
  console.log(`   Số nến: ${count} | Watch: ${watch}`);
}
if (outputFile) {
  console.log(`   Output: ${outputFile}`);
}
console.log();

crawlOHLC({ symbols, candleCount: count, watch, timeRange, outputFile: outputFile || undefined });
