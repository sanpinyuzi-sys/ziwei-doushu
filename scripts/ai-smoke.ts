import { writeFileSync } from 'node:fs';
import { buildChartContext, INTERPRET_SYSTEM } from '../lib/ai/client';
import { generateChart } from '../lib/ziwei/algorithm';

// 测试用盘：1990-05-15 08:00 男（公开测试数据，非用户本人信息）
const chart = generateChart({ year: 1990, month: 5, day: 15, hour: 4, gender: 'male' });
const system = `${INTERPRET_SYSTEM}\n\n以下是命主的完整命盘数据（以此为准解读）：\n${buildChartContext(chart)}`;
writeFileSync('/tmp/ai-system.txt', system);
writeFileSync('/tmp/ai-context.txt', buildChartContext(chart));
console.log('system chars:', system.length, '| context lines:', buildChartContext(chart).split('\n').length);
