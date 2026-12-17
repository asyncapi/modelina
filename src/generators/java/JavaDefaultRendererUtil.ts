import {
  ConstrainedEnumModel,
  ConstrainedObjectPropertyModel,
  ConstrainedReferenceModel
} from '../../models';

const INTEGER_LITERAL_PATTERN = /^[+-]?\d+$/;
const MIN_JAVA_LONG = BigInt('-9223372036854775808');
const MAX_JAVA_LONG = BigInt('9223372036854775807');

export class JavaDefaultRendererUtil {
  private static parseValidJavaLong(decimal: string): bigint | undefined {
    if (!INTEGER_LITERAL_PATTERN.test(decimal)) {
      return undefined;
    }
    const value = BigInt(decimal);
    if (value < MIN_JAVA_LONG || value > MAX_JAVA_LONG) {
      return undefined;
    }
    return value;
  }

  private static formatLongDefault(rawDefault: unknown): string | undefined {
    if (
      (typeof rawDefault === 'number' && Number.isInteger(rawDefault)) ||
      typeof rawDefault === 'bigint'
    ) {
      const parsed = this.parseValidJavaLong(String(rawDefault));
      return parsed !== undefined ? `${parsed.toString()}L` : undefined;
    }
    if (typeof rawDefault === 'string') {
      const parsed = this.parseValidJavaLong(rawDefault.trim());
      return parsed !== undefined ? `${parsed.toString()}L` : undefined;
    }
    return undefined;
  }

  private static renderEnumDefault(
    property: ConstrainedObjectPropertyModel
  ): string | undefined {
    if (
      !(property.property instanceof ConstrainedReferenceModel) ||
      !(property.property.ref instanceof ConstrainedEnumModel)
    ) {
      return undefined;
    }
    const defaultEnumValue = property.property.ref.values.find(
      (valueModel) =>
        valueModel.originalInput === property.property.originalInput.default
    );
    if (defaultEnumValue === undefined) {
      return `private ${property.property.type} ${property.propertyName};`;
    }
    return `private ${property.property.type} ${property.propertyName} = ${property.property.type}.${defaultEnumValue.key};`;
  }

  static renderFieldWithDefault(
    property: ConstrainedObjectPropertyModel
  ): string {
    if (property.property.type === 'LocalDate') {
      return `private ${property.property.type} ${property.propertyName} = LocalDate.parse("${property.property.originalInput.default}");`;
    }
    if (property.property.type === 'OffsetTime') {
      return `private ${property.property.type} ${property.propertyName} = OffsetTime.parse("${property.property.originalInput.default}");`;
    }
    if (property.property.options?.format === 'date-time') {
      if (property.property.type === 'java.time.OffsetDateTime') {
        return `private ${property.property.type} ${property.propertyName} = java.time.OffsetDateTime.parse("${property.property.originalInput.default}");`;
      } else if (property.property.type === 'Instant') {
        return `private ${property.property.type} ${property.propertyName} = Instant.parse("${property.property.originalInput.default}");`;
      }
    }
    if (property.property.type === 'UUID') {
      return `private ${property.property.type} ${property.propertyName} = UUID.fromString("${property.property.originalInput.default}");`;
    }
    if (property.property.type === 'String') {
      return `private ${property.property.type} ${property.propertyName} = "${property.property.originalInput.default}";`;
    }
    if (property.property.type === 'BigDecimal') {
      return `private ${property.property.type} ${property.propertyName} = new BigDecimal(${property.property.originalInput.default});`;
    }
    if (
      property.property.type === 'Long' ||
      property.property.type === 'long'
    ) {
      const formattedLong = this.formatLongDefault(
        property.property.originalInput.default
      );
      if (formattedLong !== undefined) {
        return `private ${property.property.type} ${property.propertyName} = ${formattedLong};`;
      }
    }
    const enumDefault = this.renderEnumDefault(property);
    if (enumDefault !== undefined) {
      return enumDefault;
    }
    return `private ${property.property.type} ${property.propertyName} = ${property.property.originalInput.default};`;
  }
}
