<?php

// 01.07 модель записи истории переходов заявки между этапами и статусами

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ApplicationTransition extends Model
{
    protected $fillable = [
        'application_id',
        'from_stage_id',
        'to_stage_id',
        'from_stage_title',
        'to_stage_title',
        'from_status',
        'to_status',
        'action',
        'user_id',
    ];

    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function fromStage(): BelongsTo
    {
        return $this->belongsTo(SelectionStage::class, 'from_stage_id');
    }

    public function toStage(): BelongsTo
    {
        return $this->belongsTo(SelectionStage::class, 'to_stage_id');
    }
}
