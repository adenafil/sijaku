import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';

export async function validateDto<T extends object>(
  dtoClass: new () => T,
  payload: unknown,
): Promise<{ data?: T; error?: string }> {
  const dto = plainToInstance(dtoClass, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  if (errors.length > 0) {
    return { error: formatValidationErrors(errors) };
  }

  return { data: dto };
}

export function formatValidationErrors(errors: ValidationError[]): string {
  const messages: string[] = [];

  const collect = (error: ValidationError, parentPath?: string) => {
    const currentPath = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    if (error.constraints) {
      messages.push(
        ...Object.values(error.constraints).map(
          (message) => `${currentPath}: ${message}`,
        ),
      );
    }

    if (error.children?.length) {
      error.children.forEach((child) => collect(child, currentPath));
    }
  };

  errors.forEach((error) => collect(error));
  return messages.length > 0 ? messages.join('; ') : 'Invalid payload';
}
