<?php

// 01.07 привязка заявки к текущему этапу отбора мероприятия

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->foreignId('current_stage_id')
                ->nullable()
                ->after('status')
                ->constrained('selection_stages')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('current_stage_id');
        });
    }
};
