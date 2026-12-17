export default {
  base: '/atillayalcin-ai-os/',
  title: 'ATILLAYALCIN_AI_OS v324.0.1',
  description: 'Local-First Multi-Agent Operating System for OpenCode 2.x',
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Agents', link: '/reference/agents' },
      { text: 'Commands', link: '/reference/commands' },
      { text: 'Skills', link: '/reference/skills' },
      { text: 'MCP & Automations', link: '/guides/mcp-setup' }
    ],
    sidebar: [
      {
        text: 'Reference (Auto-Generated)',
        items: [
          { text: '10 Live Agents', link: '/reference/agents' },
          { text: '27 Slash Commands', link: '/reference/commands' },
          { text: '10 Domain Skills', link: '/reference/skills' }
        ]
      },
      {
        text: 'Enterprise Guides',
        items: [
          { text: 'MCP Servers, Cross-Model Critic & Automations', link: '/guides/mcp-setup' }
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/yalcinatilla-dev/atillayalcin-ai-os' }
    ]
  }
};
