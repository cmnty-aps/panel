import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCustomResourceConfig, updateCustomResourceConfig } from '@/lib/db';
import { requireAdmin } from '@/lib/guards';
import type { CustomResourcePreset } from '@/lib/types';

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  return NextResponse.json({ config: getCustomResourceConfig() });
}

export async function PUT(req: NextRequest) {
  const auth = requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Payload tidak valid.' }, { status: 400 });
    }

    if (typeof body.enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'Status aktif custom resource harus berupa boolean.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.presets)) {
      return NextResponse.json(
        { error: 'Daftar pilihan custom resource harus berupa array.' },
        { status: 400 }
      );
    }

    if (body.presets.length > 50) {
      return NextResponse.json(
        { error: 'Maksimal 50 pilihan custom resource yang dapat disimpan.' },
        { status: 400 }
      );
    }

    const seenIds = new Set<string>();
    const validatedPresets: CustomResourcePreset[] = [];

    for (const rawItem of body.presets) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
        return NextResponse.json(
          { error: 'Setiap pilihan resource harus berupa objek yang valid.' },
          { status: 400 }
        );
      }

      const item = rawItem as Record<string, unknown>;
      const rawLabel = typeof item.label === 'string' ? item.label.trim() : '';
      if (rawLabel.length > 60) {
        return NextResponse.json(
          { error: 'Label pilihan resource maksimal 60 karakter.' },
          { status: 400 }
        );
      }

      const rawMem = Number(item.memoryLimitMb);
      if (!Number.isFinite(rawMem) || rawMem < 0) {
        return NextResponse.json(
          { error: 'Nilai memori tidak valid (gunakan 0 untuk Unlimited atau minimal 64 MB).' },
          { status: 400 }
        );
      }
      const memoryLimitMb = rawMem === 0 ? 0 : Math.round(rawMem);
      if (memoryLimitMb !== 0 && (memoryLimitMb < 64 || memoryLimitMb > 1048576)) {
        return NextResponse.json(
          { error: 'Batas memori harus 0 (Unlimited) atau antara 64 MB hingga 1048576 MB.' },
          { status: 400 }
        );
      }

      const rawCpu = Number(item.cpuLimitPercent);
      if (!Number.isFinite(rawCpu) || rawCpu < 0) {
        return NextResponse.json(
          { error: 'Nilai CPU tidak valid (gunakan 0 untuk Unlimited atau minimal 5%).' },
          { status: 400 }
        );
      }
      const cpuLimitPercent = rawCpu === 0 ? 0 : Math.round(rawCpu);
      if (cpuLimitPercent !== 0 && (cpuLimitPercent < 5 || cpuLimitPercent > 6400)) {
        return NextResponse.json(
          { error: 'Batas CPU harus 0 (Unlimited) atau antara 5% hingga 6400%.' },
          { status: 400 }
        );
      }

      let id =
        typeof item.id === 'string'
          ? item.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
          : '';
      if (!id || seenIds.has(id)) {
        id = `res_${crypto.randomBytes(4).toString('hex')}`;
        while (seenIds.has(id)) {
          id = `res_${crypto.randomBytes(4).toString('hex')}`;
        }
      }
      seenIds.add(id);

      validatedPresets.push({
        id,
        label: rawLabel,
        memoryLimitMb,
        cpuLimitPercent,
      });
    }

    const updated = await updateCustomResourceConfig({
      enabled: body.enabled,
      presets: validatedPresets,
    });

    return NextResponse.json({ config: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal menyimpan pengaturan custom resource.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
