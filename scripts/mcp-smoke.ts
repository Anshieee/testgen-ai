/**
 * Smoke test for the MCP server: spawn it over stdio exactly as an MCP client
 * (IBM Bob) does, list its tools and call each one (testgen_verify with 3 mutants).
 *   npx ts-node scripts/mcp-smoke.ts [Component]
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

async function main() {
  const component = process.argv[2] ?? 'Rating';
  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['ts-node', '--transpile-only', 'src/mcp-server.ts'],
    env: process.env as Record<string, string>
  });
  const client = new Client({ name: 'mcp-smoke', version: '1.0.0' });
  await client.connect(transport);
  const { tools } = await client.listTools();
  console.log('tools:', tools.map(t => t.name).join(', '));
  for (const name of ['testgen_analyze', 'testgen_generate', 'testgen_run']) {
    const res: any = await client.callTool({ name, arguments: { component } });
    console.log(`\n=== ${name}${res.isError ? ' (ERROR)' : ''} ===\n${res.content[0].text}`);
  }
  // verify runs the spec once per mutant: keep it small, and let progress
  // notifications keep the call alive the way a client like Bob would.
  const v: any = await client.callTool(
    { name: 'testgen_verify', arguments: { component, maxMutants: 3 } },
    undefined,
    { timeout: 60_000, resetTimeoutOnProgress: true, maxTotalTimeout: 600_000, onprogress: () => {} }
  );
  console.log(`\n=== testgen_verify${v.isError ? ' (ERROR)' : ''} ===\n${v.content[0].text}`);
  await client.close();
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
