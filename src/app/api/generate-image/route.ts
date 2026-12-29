import { NextResponse } from 'next/server';

function resolveProvider(): 'gemini' | 'openai' | null {
  const explicit = process.env.AI_IMAGE_PROVIDER?.toLowerCase();
  if (explicit === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (explicit === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return null;
}

export async function GET() {
  const provider = resolveProvider();
  const estimatedCostMyr = Number(process.env.AI_IMAGE_ESTIMATED_COST_MYR || '0.18');

  return NextResponse.json({
    configured: provider !== null,
    provider,
    estimatedCostMyr: Number.isFinite(estimatedCostMyr) ? estimatedCostMyr : 0.18,
  });
}

export async function POST(request: Request) {
  const provider = resolveProvider();
  if (!provider) {
    return NextResponse.json(
      {
        error:
          'No AI image-generation API key is configured on the server. Add GEMINI_API_KEY or OPENAI_API_KEY in .env.local, or use Copy Image Prompt.',
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as { prompt?: string };
    const prompt = body.prompt?.trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    if (provider === 'gemini') {
      // Nano Banana (Gemini native image generation) via the Interactions API.
      // Imagen models were shut down; gemini-nano-banana-2.1 is the recommended replacement.
      const apiKey = process.env.GEMINI_API_KEY!;
      const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1';

      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify({
          model,
          input: prompt,
          response_format: {
            type: 'image',
            aspect_ratio: '4:5',
            image_size: '1K',
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return NextResponse.json(
          { error: data?.error?.message || 'Gemini image API error' },
          { status: res.status }
        );
      }

      // Find the last image block in the model output steps.
      type ContentBlock = { type?: string; data?: string; mime_type?: string };
      type Step = { type?: string; content?: ContentBlock[] };
      let image: ContentBlock | undefined = data?.output_image;
      if (!image?.data) {
        for (const step of (data?.steps ?? []) as Step[]) {
          for (const block of step.content ?? []) {
            if (block.type === 'image' && block.data) image = block;
          }
        }
      }

      const b64 = image?.data;
      const mime = image?.mime_type || 'image/png';
      if (!b64) {
        return NextResponse.json(
          { error: 'No image bytes returned from Gemini.' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        provider: 'gemini',
        imageUrl: `data:${mime};base64,${b64}`,
      });
    }

    // OpenAI Images fallback provider
    const openAiKey = process.env.OPENAI_API_KEY!;
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt,
        n: 1,
        size: '1024x1792',
        response_format: 'b64_json',
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'OpenAI Image API error' },
        { status: res.status }
      );
    }

    const b64 = data?.data?.[0]?.b64_json;
    if (!b64) {
      return NextResponse.json(
        { error: 'No image bytes returned from OpenAI.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      provider: 'openai',
      imageUrl: `data:image/png;base64,${b64}`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Unexpected server image error',
      },
      { status: 500 }
    );
  }
}
