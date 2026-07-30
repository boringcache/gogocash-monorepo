/**
 * Binds one admin-created offer to an exact, reviewed Involve offer identity.
 *
 * Dry-run is the default. Apply requires a reviewed dry run plus an exact
 * database-target confirmation. The command never creates or enables offers;
 * it only stores the provider ids required by /involve/manual-click.
 *
 * Example:
 *   npm run configure:manual-offer-provider -- \
 *     --manual-offer-id=116955730846111 \
 *     --provider-offer-id=4648 \
 *     --provider-merchant-id=103494
 */
import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';

function argument(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv
    .find((value) => value.startsWith(prefix))
    ?.slice(prefix.length);
}

function positiveIntegerArgument(name: string): number {
  const value = Number(argument(name));
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`--${name} must be a positive safe integer.`);
  }
  return value;
}

function sanitizedMongoTarget(uri: string): {
  hosts: string;
  database: string | null;
} {
  const match = /^mongodb(?:\+srv)?:\/\/([^/?]+)(?:\/([^?]*))?(?:\?.*)?$/i.exec(
    uri.trim(),
  );
  if (!match) throw new Error('MONGO_URI is not a valid MongoDB URI.');
  const hosts = match[1].slice(match[1].lastIndexOf('@') + 1).toLowerCase();
  const database = match[2] ? decodeURIComponent(match[2]).trim() : '';
  return { hosts, database: database || null };
}

async function main(): Promise<void> {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is required.');

  const manualOfferId = positiveIntegerArgument('manual-offer-id');
  const providerOfferId = positiveIntegerArgument('provider-offer-id');
  const providerMerchantId = positiveIntegerArgument('provider-merchant-id');
  const apply = process.argv.includes('--apply');
  const configuredTarget = sanitizedMongoTarget(uri);
  if (apply && !configuredTarget.database) {
    throw new Error(
      'Apply requires MONGO_URI to include an explicit database name.',
    );
  }
  if (apply && !process.argv.includes('--confirm-audit-reviewed')) {
    throw new Error(
      'Apply requires a reviewed dry run and --confirm-audit-reviewed.',
    );
  }
  const expectedTarget = `${configuredTarget.hosts}/${configuredTarget.database ?? 'test'}`;
  if (apply && argument('confirm-target') !== expectedTarget) {
    throw new Error(`Apply requires --confirm-target=${expectedTarget}.`);
  }

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const database = client.db();
    const offers = database.collection<{
      _id: ObjectId;
      offer_id: number;
      merchant_id: number;
      offer_name?: string;
      source?: string | null;
      status?: string;
      disabled?: boolean;
      provider_offer_id?: number;
      provider_merchant_id?: number;
    }>('offers');
    const manual = await offers.findOne({
      offer_id: manualOfferId,
      source: 'manual',
    });
    if (!manual) throw new Error('Manual offer was not found.');

    const provider = await offers.findOne({
      offer_id: providerOfferId,
      merchant_id: providerMerchantId,
      $or: [
        { source: 'involve' },
        { source: null },
        { source: { $exists: false } },
      ],
    });
    if (!provider) {
      throw new Error(
        'No matching Involve catalogue identity exists; refresh/verify the provider catalogue before binding.',
      );
    }
    if (
      (manual.provider_offer_id !== undefined &&
        manual.provider_offer_id !== providerOfferId) ||
      (manual.provider_merchant_id !== undefined &&
        manual.provider_merchant_id !== providerMerchantId)
    ) {
      throw new Error(
        'Manual offer already has a different provider identity; refusing overwrite.',
      );
    }

    const report = {
      mode: apply ? 'apply' : 'dry-run',
      target: expectedTarget,
      manual: {
        id: String(manual._id),
        offerId: manual.offer_id,
        name: manual.offer_name ?? '',
        status: manual.status ?? null,
        disabled: manual.disabled === true,
        currentProviderOfferId: manual.provider_offer_id ?? null,
        currentProviderMerchantId: manual.provider_merchant_id ?? null,
      },
      provider: {
        offerId: provider.offer_id,
        merchantId: provider.merchant_id,
        name: provider.offer_name ?? '',
        source: provider.source ?? 'legacy-involve',
        disabled: provider.disabled === true,
      },
    };
    if (!apply) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    const result = await offers.updateOne(
      {
        _id: manual._id,
        offer_id: manualOfferId,
        source: 'manual',
        $and: [
          {
            $or: [
              { provider_offer_id: { $exists: false } },
              { provider_offer_id: providerOfferId },
            ],
          },
          {
            $or: [
              { provider_merchant_id: { $exists: false } },
              { provider_merchant_id: providerMerchantId },
            ],
          },
        ],
      },
      {
        $set: {
          provider_offer_id: providerOfferId,
          provider_merchant_id: providerMerchantId,
        },
      },
    );
    if (result.matchedCount !== 1) {
      throw new Error(
        'Manual offer changed after the audit; no provider binding was written.',
      );
    }
    console.log(
      JSON.stringify(
        {
          ...report,
          matched: result.matchedCount,
          modified: result.modifiedCount,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.close();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
