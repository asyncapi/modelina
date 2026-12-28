/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { ConstrainedEnumModel, EnumModel } from '../../../models';
import {
  NO_NUMBER_START_CHAR,
  NO_DUPLICATE_ENUM_KEYS,
  NO_EMPTY_VALUE,
  NO_RESERVED_KEYWORDS
} from '../../../helpers/Constraints';
import { FormatHelpers } from '../../../helpers';
import { isReservedPythonKeyword } from '../Constants';
import {
  PythonEnumKeyConstraint,
  PythonEnumValueConstraint
} from '../PythonGenerator';

export type ModelEnumKeyConstraints = {
  NO_SPECIAL_CHAR: (value: string) => string;
  NO_NUMBER_START_CHAR: (value: string) => string;
  NO_DUPLICATE_KEYS: (
    constrainedEnumModel: ConstrainedEnumModel,
    enumModel: EnumModel,
    value: string,
    namingFormatter: (value: string) => string
  ) => string;
  NO_EMPTY_VALUE: (value: string) => string;
  NAMING_FORMATTER: (value: string) => string;
  NO_RESERVED_KEYWORDS: (value: string) => string;
};

export const DefaultEnumKeyConstraints: ModelEnumKeyConstraints = {
  NO_SPECIAL_CHAR: (value: string) => {
    //Exclude ` ` because it gets formatted by NAMING_FORMATTER
    //Exclude '_' because they are allowed as enum keys
    return FormatHelpers.replaceSpecialCharacters(value, {
      exclude: [' ', '_'],
      separator: '_'
    });
  },
  NO_NUMBER_START_CHAR,
  NO_DUPLICATE_KEYS: NO_DUPLICATE_ENUM_KEYS,
  NO_EMPTY_VALUE,
  NAMING_FORMATTER: FormatHelpers.toConstantCase,
  NO_RESERVED_KEYWORDS: (value: string) => {
    return NO_RESERVED_KEYWORDS(value, isReservedPythonKeyword);
  }
};

/**
 * Default constraint logic for Python, which converts the enum key into a key that is compatible with Python
 */
export function defaultEnumKeyConstraints(
  customConstraints?: Partial<ModelEnumKeyConstraints>
): PythonEnumKeyConstraint {
  const constraints = { ...DefaultEnumKeyConstraints, ...customConstraints };

  return ({ enumKey, enumModel, constrainedEnumModel }) => {
    let constrainedEnumKey = enumKey;
    constrainedEnumKey = constraints.NO_SPECIAL_CHAR(constrainedEnumKey);
    constrainedEnumKey = constraints.NO_NUMBER_START_CHAR(constrainedEnumKey);
    constrainedEnumKey = constraints.NO_EMPTY_VALUE(constrainedEnumKey);
    constrainedEnumKey = constraints.NO_RESERVED_KEYWORDS(constrainedEnumKey);
    //Make sure the enum key does not clash with existing keys. This must
    //always run, as NAMING_FORMATTER can make distinct keys collide
    //(e.g. `AB` and `ab` both become `AB`) even when the constraints
    //above left the key unchanged.
    constrainedEnumKey = constraints.NO_DUPLICATE_KEYS(
      constrainedEnumModel,
      enumModel,
      constrainedEnumKey,
      constraints.NAMING_FORMATTER!
    );
    constrainedEnumKey = constraints.NAMING_FORMATTER(constrainedEnumKey);
    return constrainedEnumKey;
  };
}

/**
 * Convert the enum value to a value that is compatible with Python
 */
export function defaultEnumValueConstraints(): PythonEnumValueConstraint {
  return ({ enumValue }) => {
    let constrainedEnumValue = enumValue;
    switch (typeof enumValue) {
      case 'string':
      case 'boolean':
        constrainedEnumValue = `"${enumValue}"`;
        break;
      case 'bigint':
      case 'number': {
        constrainedEnumValue = enumValue;
        break;
      }
      case 'object': {
        constrainedEnumValue = `"${JSON.stringify(enumValue).replace(
          /"/g,
          '\\"'
        )}"`;
        break;
      }
      default: {
        constrainedEnumValue = `"${JSON.stringify(enumValue)}"`;
      }
    }
    return constrainedEnumValue;
  };
}
