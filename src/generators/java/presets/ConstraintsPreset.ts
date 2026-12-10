import {
  ConstrainedArrayModel,
  ConstrainedFloatModel,
  ConstrainedIntegerModel,
  ConstrainedObjectModel,
  ConstrainedReferenceModel,
  ConstrainedStringModel
} from '../../../models';
import { JavaPreset } from '../JavaPreset';

export interface JavaConstraintsPresetOptions {
  useJakarta?: boolean;
  /**
   * When enabled, places `@Valid` on container type arguments (e.g. `List<@Valid MyClass>`,
   * `Set<@Valid MyClass>`) instead of on the container field itself, avoiding Bean Validation
   * deprecation warnings (`HV000271`). Defaults to `false`.
   */
  useTypeArgumentValid?: boolean;
}

function annotateContainerTypeArgument(
  type: string,
  annotation: string
): string | undefined {
  let start = 0;
  let end = type.length;
  let unwrapped = false;
  while (
    (type.startsWith('List<', start) || type.startsWith('Set<', start)) &&
    type[end - 1] === '>'
  ) {
    start = type.indexOf('<', start) + 1;
    end -= 1;
    unwrapped = true;
  }
  if (!unwrapped) {
    return undefined;
  }
  const inner = type.slice(start, end);
  if (inner.startsWith(`${annotation} `)) {
    return type;
  }
  return `${type.slice(0, start)}${annotation} ${type.slice(start)}`;
}

function applyTypeArgumentAnnotation(
  content: string,
  type: string,
  propertyName: string,
  annotatedType: string
): string | undefined {
  const needle = ` ${type} ${propertyName}`;
  let searchFrom = 0;
  while (searchFrom < content.length) {
    const idx = content.indexOf(needle, searchFrom);
    if (idx === -1) {
      return undefined;
    }
    const after = content[idx + needle.length];
    if (after === ';' || after === ' ' || after === undefined) {
      return `${content.slice(0, idx)} ${annotatedType} ${propertyName}${content.slice(idx + needle.length)}`;
    }
    searchFrom = idx + needle.length;
  }
  return undefined;
}
/**
 * Preset which extends class's getters with annotations from `javax.validation.constraints` package
 *
 * @implements {JavaPreset}
 */
export const JAVA_CONSTRAINTS_PRESET: JavaPreset<JavaConstraintsPresetOptions> =
  {
    class: {
      self({ renderer, content, options }) {
        options = options || { useJakarta: false };
        const importFrom = options.useJakarta ? 'jakarta' : 'javax';
        renderer.dependencyManager.addDependency(
          `import ${importFrom}.validation.constraints.*;`
        );
        renderer.dependencyManager.addDependency(
          `import ${importFrom}.validation.Valid;`
        );
        return content;
      },
      // eslint-disable-next-line sonarjs/cognitive-complexity
      property({ renderer, property, content, model, options }) {
        if (model.options.isExtended) {
          return '';
        }

        const annotations: string[] = [];
        let fieldContent = content;
        const validAnnotation = renderer.renderAnnotation('Valid');

        // needs cascade validation
        if (
          property.property instanceof ConstrainedReferenceModel ||
          property.property instanceof ConstrainedObjectModel
        ) {
          annotations.push(validAnnotation);
        } else if (property.property instanceof ConstrainedArrayModel) {
          const annotatedType = options?.useTypeArgumentValid
            ? annotateContainerTypeArgument(
                property.property.type,
                validAnnotation
              )
            : undefined;
          const updatedContent = annotatedType
            ? applyTypeArgumentAnnotation(
                fieldContent,
                property.property.type,
                property.propertyName,
                annotatedType
              )
            : undefined;
          if (updatedContent !== undefined) {
            fieldContent = updatedContent;
          } else {
            annotations.push(validAnnotation);
          }
        }

        if (property.required) {
          annotations.push(renderer.renderAnnotation('NotNull'));
        }
        const originalInput = property.property.originalInput;

        // string
        if (property.property instanceof ConstrainedStringModel) {
          const pattern = originalInput['pattern'];
          if (pattern !== undefined) {
            annotations.push(
              renderer.renderAnnotation('Pattern', {
                regexp: renderer.renderStringLiteral(pattern)
              })
            );
          }
          const minLength = originalInput['minLength'];
          const maxLength = originalInput['maxLength'];
          if (minLength !== undefined || maxLength !== undefined) {
            annotations.push(
              renderer.renderAnnotation('Size', {
                min: minLength,
                max: maxLength
              })
            );
          }
        }

        // number/integer
        if (
          property.property instanceof ConstrainedFloatModel ||
          property.property instanceof ConstrainedIntegerModel
        ) {
          const minimum = originalInput['minimum'];
          if (minimum !== undefined) {
            annotations.push(renderer.renderAnnotation('Min', minimum));
          }
          const exclusiveMinimum = originalInput['exclusiveMinimum'];
          if (exclusiveMinimum !== undefined) {
            annotations.push(
              renderer.renderAnnotation('Min', exclusiveMinimum + 1)
            );
          }
          const maximum = originalInput['maximum'];
          if (maximum !== undefined) {
            annotations.push(renderer.renderAnnotation('Max', maximum));
          }
          const exclusiveMaximum = originalInput['exclusiveMaximum'];
          if (exclusiveMaximum !== undefined) {
            annotations.push(
              renderer.renderAnnotation('Max', exclusiveMaximum - 1)
            );
          }
        }

        // array
        if (property.property instanceof ConstrainedArrayModel) {
          const minItems = originalInput['minItems'];
          const maxItems = originalInput['maxItems'];
          if (minItems !== undefined || maxItems !== undefined) {
            annotations.push(
              renderer.renderAnnotation('Size', {
                min: minItems,
                max: maxItems
              })
            );
          }
        }

        return renderer.renderBlock([...annotations, fieldContent]);
      }
    }
  };
