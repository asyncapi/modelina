import {
  CSHARP_JSON_SERIALIZER_PRESET,
  CSHARP_NEWTONSOFT_SERIALIZER_PRESET,
  CSharpGenerator,
  JavaGenerator,
  PythonGenerator,
  TS_COMMON_PRESET,
  TypeScriptGenerator
} from '../../src/generators';

describe('Cross-language falsy const handling', () => {
  const doc = {
    $id: 'FalsyConsts',
    type: 'object',
    properties: {
      zeroCount: { type: 'integer', const: 0 },
      disabledFlag: { type: 'boolean', const: false },
      emptyLabel: { type: 'string', const: '' },
      nullMarker: { type: 'null', const: null }
    },
    required: ['zeroCount', 'disabledFlag', 'emptyLabel', 'nullMarker']
  };

  test('CSharpGenerator does not emit undefined const assignments for non-string falsy consts', async () => {
    const classModels = await new CSharpGenerator({
      modelType: 'class'
    }).generate(doc);
    expect(classModels).toHaveLength(1);
    const classCode = classModels[0].result;
    expect(classCode).not.toContain('= undefined');
    expect(classCode).toContain('private int zeroCount;');
    expect(classCode).toContain('private bool disabledFlag;');
    expect(classCode).toContain('private const string emptyLabel = "";');

    const autoPropModels = await new CSharpGenerator({
      modelType: 'class',
      autoImplementedProperties: true
    }).generate(doc);
    expect(autoPropModels[0].result).not.toContain('= undefined');
    expect(autoPropModels[0].result).toContain(
      'public int ZeroCount { get; set; }'
    );
    expect(autoPropModels[0].result).toContain(
      'public const string EmptyLabel = "";'
    );

    const recordModels = await new CSharpGenerator({
      modelType: 'record'
    }).generate(doc);
    expect(recordModels[0].result).not.toContain('= undefined');
    expect(recordModels[0].result).toContain(
      'public required int ZeroCount { get; init; }'
    );
    expect(recordModels[0].result).toContain(
      'public const string EmptyLabel = "";'
    );

    const jsonSerializerModels = await new CSharpGenerator({
      modelType: 'class',
      presets: [CSHARP_JSON_SERIALIZER_PRESET]
    }).generate(doc);
    expect(jsonSerializerModels[0].result).not.toContain('= undefined');
    expect(jsonSerializerModels[0].result).toContain(
      'if (propertyName == "zeroCount")'
    );
    expect(jsonSerializerModels[0].result).not.toContain(
      'if (propertyName == "emptyLabel")'
    );

    const newtonsoftModels = await new CSharpGenerator({
      modelType: 'class',
      presets: [CSHARP_NEWTONSOFT_SERIALIZER_PRESET]
    }).generate(doc);
    expect(newtonsoftModels[0].result).not.toContain('= undefined');
    expect(newtonsoftModels[0].result).toContain('jo["zeroCount"]');
    expect(newtonsoftModels[0].result).not.toContain('jo["emptyLabel"]');
  });

  test('PythonGenerator class renderer does not emit undefined assignments for non-string falsy consts', async () => {
    const models = await new PythonGenerator().generate(doc);
    expect(models).toHaveLength(1);
    const code = models[0].result;
    expect(code).not.toContain('= undefined');
    expect(code).toContain("self._zero_count: int = input['zero_count']");
    expect(code).toContain(
      "self._disabled_flag: bool = input['disabled_flag']"
    );
    expect(code).toContain("self._empty_label: str = ''");
  });

  test('TypeScriptGenerator keeps constructor and unmarshal in sync for non-string falsy consts', async () => {
    const models = await new TypeScriptGenerator({
      modelType: 'class',
      presets: [
        {
          preset: TS_COMMON_PRESET,
          options: { marshalling: true }
        }
      ]
    }).generate(doc);
    expect(models).toHaveLength(1);
    const code = models[0].result;
    expect(code).not.toMatch(/[^!=]= undefined/);
    expect(code).toContain('this._zeroCount = input.zeroCount;');
    expect(code).toContain('this._disabledFlag = input.disabledFlag;');
    expect(code).toContain("private _emptyLabel: '' = '';");
    expect(code).toContain('obj["zeroCount"]');
    expect(code).not.toContain('obj["emptyLabel"]');
  });

  test('JavaGenerator does not emit undefined assignments for non-string falsy consts', async () => {
    const models = await new JavaGenerator().generate(doc);
    expect(models).toHaveLength(1);
    const code = models[0].result;
    expect(code).not.toContain('= undefined');
    expect(code).toContain('private int zeroCount;');
    expect(code).toContain('private boolean disabledFlag;');
    expect(code).toContain('private final String emptyLabel = "";');
  });
});
