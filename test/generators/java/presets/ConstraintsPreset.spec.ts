import {
  JavaGenerator,
  JAVA_CONSTRAINTS_PRESET,
  JAVA_JACKSON_PRESET
} from '../../../../src/generators';

describe('JAVA_CONSTRAINTS_PRESET', () => {
  const doc = {
    $id: 'Clazz',
    type: 'object',
    properties: {
      min_number_prop: { type: 'number', minimum: 0 },
      max_number_prop: { type: 'number', exclusiveMaximum: 100 },
      array_prop: { type: 'array', minItems: 2, maxItems: 3 },
      string_prop: {
        type: 'string',
        pattern: '^\\w+("\\.\\w+)*$',
        minLength: 3
      }
    },
    required: ['min_number_prop', 'max_number_prop']
  };

  test('should render javax constraints annotations by default', async () => {
    const generator = new JavaGenerator({ presets: [JAVA_CONSTRAINTS_PRESET] });
    const expectedDependencies = [
      'import java.util.Map;',
      'import javax.validation.constraints.*;',
      'import javax.validation.Valid;'
    ];

    const models = await generator.generate(doc);
    expect(models).toHaveLength(1);
    expect(models[0].result).toMatchSnapshot();
    expect(models[0].dependencies).toEqual(expectedDependencies);
  });

  test('should render javax constraints annotations when configured', async () => {
    const generator = new JavaGenerator({
      presets: [
        {
          preset: JAVA_CONSTRAINTS_PRESET,
          options: {
            useJakarta: false
          }
        }
      ]
    });
    const expectedDependencies = [
      'import java.util.Map;',
      'import javax.validation.constraints.*;',
      'import javax.validation.Valid;'
    ];

    const models = await generator.generate(doc);
    expect(models).toHaveLength(1);
    expect(models[0].result).toMatchSnapshot();
    expect(models[0].dependencies).toEqual(expectedDependencies);
  });

  test('should render jakarta constraints annotations from when configured', async () => {
    const generator = new JavaGenerator({
      presets: [
        {
          preset: JAVA_CONSTRAINTS_PRESET,
          options: {
            useJakarta: true
          }
        }
      ]
    });
    const expectedDependencies = [
      'import java.util.Map;',
      'import jakarta.validation.constraints.*;',
      'import jakarta.validation.Valid;'
    ];

    const models = await generator.generate(doc);
    expect(models).toHaveLength(1);
    expect(models[0].result).toMatchSnapshot();
    expect(models[0].dependencies).toEqual(expectedDependencies);
  });

  test('should not render anything when isExtended is true', async () => {
    const extend = {
      $id: 'extend',
      type: 'object',
      properties: {
        extendProp: {
          type: 'string'
        }
      },
      required: ['extendProp']
    };
    const extendDoc = {
      $id: 'extendDoc',
      allOf: [extend]
    };
    const generator = new JavaGenerator({
      presets: [JAVA_CONSTRAINTS_PRESET],
      processorOptions: {
        jsonSchema: {
          allowInheritance: true
        }
      }
    });
    const models = await generator.generate(extendDoc);
    expect(models).toHaveLength(2);
    expect(models.map((model) => model.result)).toMatchSnapshot();
  });

  describe('useTypeArgumentValid', () => {
    const containerDoc = {
      $id: 'Container',
      type: 'object',
      properties: {
        single_item: { $ref: '#/definitions/Item' },
        items: {
          type: 'array',
          minItems: 1,
          maxItems: 5,
          items: { $ref: '#/definitions/Item' }
        },
        unique_items: {
          type: 'array',
          uniqueItems: true,
          items: { $ref: '#/definitions/Item' }
        },
        matrix: {
          type: 'array',
          items: {
            type: 'array',
            items: { $ref: '#/definitions/Item' }
          }
        }
      },
      required: ['items'],
      definitions: {
        Item: {
          type: 'object',
          properties: {
            name: { type: 'string' }
          }
        }
      }
    };

    test('should keep container-level @Valid on List/Set by default', async () => {
      const generator = new JavaGenerator({
        collectionType: 'List',
        presets: [JAVA_CONSTRAINTS_PRESET]
      });

      const models = await generator.generate(containerDoc);
      const container = models.find((m) => m.modelName === 'Container');
      expect(container).toBeDefined();
      expect(container?.result).toContain(
        '@Valid\n  @NotNull\n  @Size(min=1, max=5)\n  private List<Item> items;'
      );
      expect(container?.result).toContain(
        '@Valid\n  private Set<Item> uniqueItems;'
      );
    });

    test('should place @Valid on type arguments for List, Set, and nested containers when enabled', async () => {
      const generator = new JavaGenerator({
        collectionType: 'List',
        presets: [
          {
            preset: JAVA_CONSTRAINTS_PRESET,
            options: {
              useJakarta: true,
              useTypeArgumentValid: true
            }
          }
        ]
      });

      const models = await generator.generate(containerDoc);
      const container = models.find((m) => m.modelName === 'Container');
      expect(container).toBeDefined();
      expect(container?.dependencies).toContain(
        'import jakarta.validation.Valid;'
      );
      // Non-container reference keeps field-level @Valid
      expect(container?.result).toContain('@Valid\n  private Item singleItem;');
      // List keeps @NotNull/@Size on the field and moves @Valid onto the type argument
      expect(container?.result).toContain(
        '@NotNull\n  @Size(min=1, max=5)\n  private List<@Valid Item> items;'
      );
      expect(container?.result).not.toContain(
        '@Valid\n  @NotNull\n  @Size(min=1, max=5)\n  private List<'
      );
      // Set moves @Valid onto its type argument
      expect(container?.result).toContain(
        'private Set<@Valid Item> uniqueItems;'
      );
      expect(container?.result).not.toContain('@Valid\n  private Set<');
      // Nested containers annotate the innermost element type argument
      expect(container?.result).toContain(
        'private List<List<@Valid Item>> matrix;'
      );
      expect(container?.result).not.toContain('@Valid\n  private List<List<');
    });

    test('should keep field-level @Valid for native Java arrays when collectionType is Array', async () => {
      const generator = new JavaGenerator({
        collectionType: 'Array',
        presets: [
          {
            preset: JAVA_CONSTRAINTS_PRESET,
            options: {
              useTypeArgumentValid: true
            }
          }
        ]
      });

      const models = await generator.generate(containerDoc);
      const container = models.find((m) => m.modelName === 'Container');
      expect(container).toBeDefined();
      expect(container?.result).toContain(
        '@Valid\n  @NotNull\n  @Size(min=1, max=5)\n  private Item[] items;'
      );
      // uniqueItems still renders as Set<Item>, so it gets type-argument @Valid
      expect(container?.result).toContain(
        'private Set<@Valid Item> uniqueItems;'
      );
    });

    test('should work together with JAVA_JACKSON_PRESET', async () => {
      const generator = new JavaGenerator({
        collectionType: 'List',
        presets: [
          JAVA_JACKSON_PRESET,
          {
            preset: JAVA_CONSTRAINTS_PRESET,
            options: {
              useTypeArgumentValid: true
            }
          }
        ]
      });

      const models = await generator.generate(containerDoc);
      const container = models.find((m) => m.modelName === 'Container');
      expect(container).toBeDefined();
      expect(container?.result).toContain(
        '@NotNull\n  @Size(min=1, max=5)\n  private List<@Valid Item> items;'
      );
      expect(container?.result).toContain(
        '@JsonInclude(JsonInclude.Include.NON_NULL)\n  private Set<@Valid Item> uniqueItems;'
      );
      expect(container?.result).toContain(
        '@JsonInclude(JsonInclude.Include.NON_NULL)\n  private List<List<@Valid Item>> matrix;'
      );
    });
  });
});
