import { describe, it, expect } from 'vitest';
import { isAIRelated, shouldFilterStory, filterStories } from '../filter';
import { HNStory } from '../api';

function makeStory(overrides: Partial<HNStory> = {}): HNStory {
  return {
    id: 1,
    type: 'story',
    by: 'user',
    time: 1000000,
    title: 'A normal story',
    score: 10,
    descendants: 5,
    ...overrides,
  };
}

// ─── isAIRelated ────────────────────────────────────────────────────────────

describe('isAIRelated', () => {
  describe('should match AI terms', () => {
    it.each([
      ['standalone "AI"', 'AI is taking over'],
      ['lowercase "ai"', 'ai announcement'],
      ['OpenAI (compound)', 'OpenAI releases new model'],
      ['"LLM"', 'Building an LLM from scratch'],
      ['"llms"', 'Why LLMs are everywhere'],
      ['"GPT"', 'GPT performance benchmarks'],
      ['"ChatGPT"', 'ChatGPT usage hits record'],
      ['"machine learning"', 'machine learning tutorial'],
      ['"deep learning"', 'deep learning in 2024'],
      ['"neural network"', 'neural network explained'],
      ['"large language model"', 'A large language model case study'],
      ['"transformer"', 'transformer architecture overview'],
      ['"transformers"', 'Hugging Face transformers library'],
      ['"stable diffusion"', 'stable diffusion prompts'],
      ['"midjourney"', 'Midjourney v6 release'],
      ['"copilot"', 'GitHub Copilot review'],
      ['"anthropic"', 'Anthropic raises funding'],
      ['"claude"', 'Claude model comparison'],
      ['"gemini"', 'Google Gemini launches'],
      ['"llama"', 'Meta LLaMA weights released'],
      ['"mistral"', 'Mistral AI announcement'],
      ['"rag"', 'RAG pipelines explained'],
      ['"embeddings"', 'Vector embeddings tutorial'],
      ['"langchain"', 'LangChain framework deep dive'],
      ['"prompt engineering"', 'prompt engineering guide'],
      ['"fine-tuning"', 'fine-tuning LLMs'],
      ['"fine tuning"', 'fine tuning with LoRA'],
      ['"agi"', 'AGI timelines debate'],
      ['"alignment"', 'AI alignment research'],
      ['"inference"', 'LLM inference optimisation'],
      ['"sam altman"', 'sam altman interview'],
      ['"dario amodei"', 'dario amodei on safety'],
      ['"mcp"', 'MCP protocol explained'],
      ['"agent"', 'AI agent frameworks compared'],
      ['"agentic"', 'agentic workflows'],
    ])('%s', (_label, text) => {
      expect(isAIRelated(text)).toBe(true);
    });
  });

  describe('should NOT match false positives', () => {
    it.each([
      ['"again" contains "ai"', 'Again, why testing matters'],
      ['"email" contains "ai"', 'email delivery best practices'],
      ['"domain" contains "ai"', 'domain-driven design'],
      ['"HTML" contains "ml"', 'HTML over the wire'],
      ['"xml" contains "ml"', 'XML parsing in Go'],
      ['"gmail" contains "ai"', 'Gmail productivity tips'],
      ['"cocktail" contains "ai"', 'cocktail recipes for summer'],
      ['"trail" contains "ai"', 'trail running gear review'],
      ['"detail" contains "ai"', 'detail-oriented engineering'],
      ['"small" contains "ml"', 'small business software'],
      ['"normal" contains "ml"', 'normal distribution explained'],
      ['empty string', ''],
    ])('%s', (_label, text) => {
      expect(isAIRelated(text)).toBe(false);
    });
  });

  describe('URL matching', () => {
    it('matches AI terms in a URL path', () => {
      expect(isAIRelated('https://example.com/openai-model')).toBe(true);
    });

    it('does not match normal URLs', () => {
      expect(isAIRelated('https://example.com/some-article')).toBe(false);
    });
  });
});

// ─── shouldFilterStory ──────────────────────────────────────────────────────

describe('shouldFilterStory', () => {
  it('filters a story with an AI title', () => {
    const story = makeStory({ title: 'Show HN: I built an AI assistant' });
    expect(shouldFilterStory(story)).toBe(true);
  });

  it('filters a story with an AI URL', () => {
    const story = makeStory({
      title: 'Interesting new tool',
      url: 'https://openai.com/blog/new-model',
    });
    expect(shouldFilterStory(story)).toBe(true);
  });

  it('does not filter a clean story with no URL', () => {
    const story = makeStory({ title: 'Domain-driven design patterns' });
    expect(shouldFilterStory(story)).toBe(false);
  });

  it('does not filter a clean story with a clean URL', () => {
    const story = makeStory({
      title: 'Domain-driven design patterns',
      url: 'https://martinfowler.com/bliki/DomainDrivenDesign.html',
    });
    expect(shouldFilterStory(story)).toBe(false);
  });

  it('filters when only the URL contains AI content', () => {
    const story = makeStory({
      title: 'An interesting blog post',
      url: 'https://example.com/gpt-4-analysis',
    });
    expect(shouldFilterStory(story)).toBe(true);
  });
});

// ─── filterStories ──────────────────────────────────────────────────────────

describe('filterStories', () => {
  it('returns correct counts when nothing is filtered', () => {
    const stories = [
      makeStory({ id: 1, title: 'Rust performance tips' }),
      makeStory({ id: 2, title: 'Go concurrency patterns' }),
    ];
    const result = filterStories(stories);
    expect(result.filtered).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.aiFiltered).toBe(0);
  });

  it('removes AI stories and reflects counts accurately', () => {
    const stories = [
      makeStory({ id: 1, title: 'Rust performance tips' }),
      makeStory({ id: 2, title: 'OpenAI announces GPT-5' }),
      makeStory({ id: 3, title: 'The state of ML in 2024' }),
    ];
    const result = filterStories(stories);
    expect(result.filtered).toHaveLength(1);
    expect(result.filtered[0].id).toBe(1);
    expect(result.total).toBe(3);
    expect(result.aiFiltered).toBe(2);
  });

  it('handles an empty array', () => {
    const result = filterStories([]);
    expect(result.filtered).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(result.aiFiltered).toBe(0);
  });

  it('filters all stories when all are AI-related', () => {
    const stories = [
      makeStory({ id: 1, title: 'ChatGPT tips' }),
      makeStory({ id: 2, title: 'LLM benchmarking' }),
    ];
    const result = filterStories(stories);
    expect(result.filtered).toHaveLength(0);
    expect(result.aiFiltered).toBe(2);
  });

  it('preserves story order after filtering', () => {
    const stories = [
      makeStory({ id: 10, title: 'First clean story' }),
      makeStory({ id: 20, title: 'AI story to remove' }),
      makeStory({ id: 30, title: 'Second clean story' }),
    ];
    const result = filterStories(stories);
    expect(result.filtered.map(s => s.id)).toEqual([10, 30]);
  });
});
