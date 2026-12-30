export default {
  base: '/atillayalcin-ai-os/',
  title: 'ATILLAYALCIN_AI_OS v500.0.0',
  description: 'Sovereign Enterprise Local-First 10-Agent AI OS for OpenCode 2.x, Google Antigravity & AAIF (MCP/A2A) — EU AI Act + KVKK Art. 11 Compliant',
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Runtime & CLI', link: '/guides/cli-shred-kvkk' },
      { text: 'Agents', link: '/reference/agents' },
      { text: 'Commands (28)', link: '/reference/commands' },
      { text: 'Skills', link: '/reference/skills' },
      { text: 'MCP & Automations', link: '/guides/mcp-setup' },
      { text: '3D Twin', link: 'https://www.atillayalcin.ai/aios-3d-twin.html' }
    ],
    sidebar: [
      {
        text: 'Enterprise Guides',
        items: [
          { text: 'Deterministic Runtime CLI, Shred & KVKK', link: '/guides/cli-shred-kvkk' },
          { text: 'MCP Servers, Cross-Model Critic & Automations', link: '/guides/mcp-setup' }
        ]
      },
      {
        text: 'Reference (Auto-Generated)',
        items: [
          { text: '10 Live Agents', link: '/reference/agents' },
          { text: '28 Slash Commands', link: '/reference/commands' },
          { text: '10 Domain Skills (+39 Antigravity)', link: '/reference/skills' }
        ]
      },
      {
        text: 'Interactive Live Labs',
        items: [
          { text: '3D Isometric 10-Agent Twin', link: 'https://www.atillayalcin.ai/aios-3d-twin.html' },
          { text: 'Procurement TCO & KVKK Lab', link: 'https://www.atillayalcin.ai/procurement-twin.html' }
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/yalcinatilla-dev/atillayalcin-ai-os' }
    ]
  }
};
