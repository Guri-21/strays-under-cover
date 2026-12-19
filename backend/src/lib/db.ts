import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

export const TABLE = process.env.TABLE_NAME ?? 'strays-local';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

// Key helpers: one table, a few item types.
export const reportKey = (id: string) => `REP#${id}`;
export const volunteerKey = (sub: string) => `VOL#${sub}`;

/** DynamoDB errors are matched by name so this works with any SDK error class instance. */
export const isConditionFailed = (e: unknown) => (e as { name?: string })?.name === 'ConditionalCheckFailedException';
