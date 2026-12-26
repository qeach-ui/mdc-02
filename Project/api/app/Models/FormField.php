<?php

// 01.05 модель отдельного поля формы заявки (подпись, тип из разрешённого списка, обязательность и варианты выбора)

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FormField extends Model
{
    protected $fillable = [
        'nomination_id',
        'label',
        'type',
        'is_required',
        'options',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'options' => 'array',
        ];
    }

    public function nomination(): BelongsTo
    {
        return $this->belongsTo(Nomination::class);
    }
}
