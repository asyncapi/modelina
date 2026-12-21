import {
  ConstrainedFloatModel,
  ConstrainedObjectModel,
  ConstrainedObjectPropertyModel,
  InputMetaModel
} from '../../../../src';
import { DartGenerator, DART_JSON_PRESET } from '../../../../src/generators';

describe('DART_JSON_PRESET', () => {
  let generator: DartGenerator;
  beforeEach(() => {
    generator = new DartGenerator({ presets: [DART_JSON_PRESET] });
  });

  test('should render json annotations', async () => {
    const model = new ConstrainedObjectModel('Clazz', undefined, {}, 'Clazz', {
      minNumberProp: new ConstrainedObjectPropertyModel(
        'minNumberProp',
        'min_number_prop',
        false,
        new ConstrainedFloatModel('minNumberProp', undefined, {}, 'double')
      ),
      maxNumberProp: new ConstrainedObjectPropertyModel(
        'maxNumberProp',
        'max_number_prop',
        false,
        new ConstrainedFloatModel('maxNumberProp', undefined, {}, 'double')
      )
    });
    const inputModel = new InputMetaModel();

    const classModel = await generator.renderClass(model, inputModel);
    const expectedDependencies = [
      `import 'package:json_annotation/json_annotation.dart';`,
      `part 'clazz.g.dart';`,
      '@JsonSerializable()'
    ];
    expect(classModel.result).toMatchSnapshot();
    expect(classModel.dependencies).toEqual(expectedDependencies);
  });

  test('should render enum items with JsonValue annotations', async () => {
    const models = await generator.generate({
      $id: 'CoachRole',
      type: 'string',
      enum: ['USER', 'COACH']
    });
    expect(models[0].result).toContain('@JsonValue("USER") USER');
    expect(models[0].result).toContain('@JsonValue("COACH") COACH');
  });
});
